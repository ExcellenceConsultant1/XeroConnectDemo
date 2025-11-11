import type { Express } from "express";
import { createServer, type Server } from "http";
import { XeroClient } from "xero-node";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { storage } from "./storage";
import path from "path";
import express from "express";

const xero = new XeroClient({
  clientId: process.env.XERO_CLIENT_ID || "",
  clientSecret: process.env.XERO_CLIENT_SECRET || "",
  redirectUris: [process.env.XERO_REDIRECT_URI || ""],
  scopes: ["accounting.transactions.read", "accounting.contacts.read", "accounting.settings.read", "accounting.reports.read"],
});

interface FinancialData {
  revenue: string;
  expenses: string;
  netProfit: string;
  grossProfit: string;
}

function parseXeroValue(value: string): number {
  if (!value || value === "") return 0;
  
  let cleanValue = value.trim();
  let isNegative = false;
  
  if (cleanValue.startsWith("(") && cleanValue.endsWith(")")) {
    isNegative = true;
    cleanValue = cleanValue.slice(1, -1);
  }
  
  cleanValue = cleanValue.replace(/,/g, "");
  const numValue = parseFloat(cleanValue) || 0;
  
  return isNegative ? -numValue : numValue;
}

function parseProfitLossReport(report: any): FinancialData {
  const result: FinancialData = {
    revenue: "0.00",
    expenses: "0.00",
    netProfit: "0.00",
    grossProfit: "0.00",
  };

  if (!report || !report.rows) {
    return result;
  }

  for (const row of report.rows) {
    if (row.rowType === "Section") {
      const title = row.title?.toLowerCase() || "";
      const rows = row.rows || [];

      for (const subRow of rows) {
        if (subRow.rowType === "SummaryRow") {
          const cells = subRow.cells || [];
          const label = cells[0]?.value?.toLowerCase() || "";
          const valueStr = cells[1]?.value || "0.00";
          const value = parseXeroValue(valueStr);

          if (label.includes("total income") || label.includes("total revenue")) {
            result.revenue = value.toFixed(2);
          } else if (label.includes("gross profit")) {
            result.grossProfit = value.toFixed(2);
          } else if (label.includes("net profit") || label.includes("net loss")) {
            result.netProfit = value.toFixed(2);
          } else if (title.includes("expense") || title.includes("operating") || title.includes("cost of sales")) {
            if (label.includes("total")) {
              const currentExpenses = parseFloat(result.expenses.replace(/,/g, "")) || 0;
              result.expenses = (currentExpenses + Math.abs(value)).toFixed(2);
            }
          }
        }
      }
    }
  }

  return result;
}

async function getFirstTenantId(): Promise<string> {
  await xero.updateTenants();
  const tenants = xero.tenants;
  if (!tenants || tenants.length === 0) {
    throw new Error("No Xero organizations connected");
  }
  return tenants[0].tenantId;
}

async function ensureValidToken() {
  const dbToken = await storage.getXeroToken();
  
  if (!dbToken || !dbToken.accessToken || !dbToken.refreshToken) {
    throw new Error("Not authenticated");
  }

  const tokenSet = {
    access_token: dbToken.accessToken,
    refresh_token: dbToken.refreshToken,
    expires_at: dbToken.expiresAt ?? undefined,
  };

  await xero.setTokenSet(tokenSet);
  await xero.updateTenants();

  const expiresAtSeconds = tokenSet.expires_at;
  const nowMillis = Date.now();
  const bufferMillis = 60000;
  
  if (expiresAtSeconds && nowMillis >= (expiresAtSeconds * 1000 - bufferMillis)) {
    console.log("[Auth] Token expired or expiring soon, refreshing...");
    try {
      const newTokenSet = await xero.refreshToken();
      await storage.saveXeroToken({
        accessToken: newTokenSet.access_token,
        refreshToken: newTokenSet.refresh_token,
        expiresAt: newTokenSet.expires_at,
      });
      console.log("[Auth] Token refreshed successfully and saved to database");
      await xero.updateTenants();
    } catch (error) {
      console.error("[Auth] Failed to refresh token:", error);
      await storage.clearXeroTokens();
      throw new Error("Token refresh failed");
    }
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  app.get("/api/status", async (req, res) => {
    const dbToken = await storage.getXeroToken();
    res.json({ connected: !!dbToken?.accessToken });
  });

  app.post("/api/disconnect", async (req, res) => {
    console.log("[Auth] Disconnecting from Xero");
    await storage.clearXeroTokens();
    res.json({ success: true });
  });

  app.get("/api/connect", async (req, res) => {
    try {
      console.log("[Auth] Initiating OAuth flow");
      const consentUrl = await xero.buildConsentUrl();
      console.log("[Auth] Redirecting to:", consentUrl);
      res.redirect(consentUrl);
    } catch (error) {
      console.error("[Auth] Error building consent URL:", error);
      res.status(500).json({ error: "Failed to initiate OAuth" });
    }
  });

  app.get("/callback", async (req, res) => {
    try {
      console.log("[Auth] Callback received with code");
      
      const fullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
      console.log("[Auth] Full callback URL:", fullUrl);

      const tokenSet = await xero.apiCallback(fullUrl);
      console.log("[Auth] Token received successfully");
      
      await storage.saveXeroToken({
        accessToken: tokenSet.access_token,
        refreshToken: tokenSet.refresh_token,
        expiresAt: tokenSet.expires_at,
      });
      console.log("[Auth] Token saved to database");
      
      await xero.updateTenants();
      const tenants = xero.tenants;
      
      if (tenants && tenants.length > 0) {
        console.log("[Auth] Connected to", tenants.length, "organization(s)");
      }

      res.redirect("/");
    } catch (error) {
      console.error("[Auth] Callback error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.get("/api/invoices", async (req, res) => {
    try {
      console.log("[API] Fetching invoices");
      await ensureValidToken();
      const tenantId = await getFirstTenantId();
      
      const response = await xero.accountingApi.getInvoices(
        tenantId,
        undefined,
        undefined,
        undefined,
        undefined,
        ['DRAFT', 'SUBMITTED', 'AUTHORISED', 'PAID', 'VOIDED'],
        undefined,
        undefined,
        5
      );
      console.log("[API] Invoices fetched:", response.body.invoices?.length || 0);
      
      res.json(response.body.invoices || []);
    } catch (error) {
      console.error("[API] Error fetching invoices:", error);
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  app.get("/api/gl", async (req, res) => {
    try {
      console.log("[API] Fetching general ledger accounts");
      await ensureValidToken();
      const tenantId = await getFirstTenantId();
      
      const response = await xero.accountingApi.getAccounts(tenantId);
      console.log("[API] GL accounts fetched:", response.body.accounts?.length || 0);
      
      res.json(response.body.accounts || []);
    } catch (error) {
      console.error("[API] Error fetching GL:", error);
      res.status(500).json({ error: "Failed to fetch general ledger" });
    }
  });

  app.get("/api/xero/general-ledger", async (req, res) => {
    try {
      const companyId = req.query.company_id as string;
      
      if (!companyId) {
        return res.status(400).json({ error: "company_id parameter is required" });
      }
      
      console.log(`[API] Fetching general ledger for company ${companyId}`);
      await ensureValidToken();
      await xero.updateTenants();
      
      const tenant = xero.tenants?.find(t => t.tenantId === companyId);
      if (!tenant) {
        return res.status(404).json({ error: "Company not found or not connected" });
      }
      
      const accountsResponse = await xero.accountingApi.getAccounts(companyId);
      const accounts = accountsResponse.body.accounts || [];
      
      const journalsResponse = await xero.accountingApi.getManualJournals(companyId);
      const journals = journalsResponse.body.manualJournals || [];
      
      const ledgerEntries = [];
      
      for (const journal of journals) {
        const date = journal.date ? new Date(journal.date).toLocaleDateString() : "";
        
        if (journal.journalLines) {
          for (const line of journal.journalLines) {
            const account = accounts.find(a => a.accountID === line.accountID);
            const accountName = account ? account.name : line.accountCode || "Unknown";
            
            ledgerEntries.push({
              date,
              account: accountName,
              debit: line.lineAmount && line.lineAmount > 0 ? line.lineAmount.toFixed(2) : "",
              credit: line.lineAmount && line.lineAmount < 0 ? Math.abs(line.lineAmount).toFixed(2) : "",
              description: line.description || journal.narration || ""
            });
          }
        }
      }
      
      console.log(`[API] GL entries fetched:`, ledgerEntries.length);
      
      res.json({
        companyId,
        companyName: tenant.tenantName,
        ledgerEntries
      });
    } catch (error) {
      console.error("[API] Error fetching general ledger:", error);
      res.status(500).json({ error: "Failed to fetch general ledger data" });
    }
  });

  app.get("/api/reports/profit-loss", async (req, res) => {
    try {
      console.log("[API] Fetching Profit & Loss report");
      await ensureValidToken();
      const tenantId = await getFirstTenantId();
      
      const response = await xero.accountingApi.getReportProfitAndLoss(tenantId);
      console.log("[API] Profit & Loss report fetched");
      
      res.json(response.body.reports?.[0] || {});
    } catch (error) {
      console.error("[API] Error fetching Profit & Loss:", error);
      res.status(500).json({ error: "Failed to fetch Profit & Loss report" });
    }
  });

  app.get("/api/reports/balance-sheet", async (req, res) => {
    try {
      console.log("[API] Fetching Balance Sheet report");
      await ensureValidToken();
      const tenantId = await getFirstTenantId();
      
      const response = await xero.accountingApi.getReportBalanceSheet(tenantId);
      console.log("[API] Balance Sheet report fetched");
      
      res.json(response.body.reports?.[0] || {});
    } catch (error) {
      console.error("[API] Error fetching Balance Sheet:", error);
      res.status(500).json({ error: "Failed to fetch Balance Sheet report" });
    }
  });

  app.get("/api/connections", async (req, res) => {
    try {
      console.log("[API] Fetching connections/tenants");
      await ensureValidToken();
      await xero.updateTenants();
      
      const tenants = xero.tenants || [];
      console.log("[API] Found", tenants.length, "connected organizations");
      
      res.json(tenants);
    } catch (error) {
      console.error("[API] Error fetching connections:", error);
      res.status(500).json({ error: "Failed to fetch connections" });
    }
  });

  app.get("/api/fetch-all-reports", async (req, res) => {
    try {
      console.log("[API] Fetching reports for all connected organizations");
      await ensureValidToken();
      await xero.updateTenants();
      
      const tenants = xero.tenants || [];
      console.log("[API] Processing", tenants.length, "organizations");
      
      const allReports = [];
      
      for (const tenant of tenants) {
        try {
          console.log(`[API] Fetching Profit & Loss for ${tenant.tenantName} (${tenant.tenantId})`);
          
          const plResponse = await xero.accountingApi.getReportProfitAndLoss(tenant.tenantId);
          const bsResponse = await xero.accountingApi.getReportBalanceSheet(tenant.tenantId);
          
          const plReport = plResponse.body.reports?.[0] || null;
          const financialData = parseProfitLossReport(plReport);
          
          allReports.push({
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
            tenantType: tenant.tenantType,
            profitLoss: plReport,
            balanceSheet: bsResponse.body.reports?.[0] || null,
            financialData,
          });
          
          console.log(`[API] Successfully fetched reports for ${tenant.tenantName}`);
        } catch (error) {
          console.error(`[API] Error fetching reports for ${tenant.tenantName}:`, error);
          allReports.push({
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
            tenantType: tenant.tenantType,
            error: "Failed to fetch reports for this organization",
          });
        }
      }
      
      console.log("[API] Completed fetching reports for all organizations");
      res.json({
        totalOrganizations: tenants.length,
        reports: allReports,
      });
    } catch (error) {
      console.error("[API] Error in fetch-all-reports:", error);
      res.status(500).json({ error: "Failed to fetch reports for all organizations" });
    }
  });

  app.get("/api/download-reports", async (req, res) => {
    try {
      const format = (req.query.format as string) || 'json';
      console.log(`[API] Downloading reports for all connected organizations in ${format} format`);
      
      await ensureValidToken();
      await xero.updateTenants();
      
      const tenants = xero.tenants || [];
      console.log("[API] Processing", tenants.length, "organizations for download");
      
      const allReports = [];
      
      for (const tenant of tenants) {
        try {
          console.log(`[API] Fetching reports for download: ${tenant.tenantName} (${tenant.tenantId})`);
          
          const plResponse = await xero.accountingApi.getReportProfitAndLoss(tenant.tenantId);
          const bsResponse = await xero.accountingApi.getReportBalanceSheet(tenant.tenantId);
          
          const plReport = plResponse.body.reports?.[0] || null;
          const financialData = parseProfitLossReport(plReport);
          
          allReports.push({
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
            tenantType: tenant.tenantType,
            profitLoss: plReport,
            balanceSheet: bsResponse.body.reports?.[0] || null,
            financialData,
          });
          
          console.log(`[API] Successfully fetched reports for ${tenant.tenantName}`);
        } catch (error) {
          console.error(`[API] Error fetching reports for ${tenant.tenantName}:`, error);
          allReports.push({
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
            tenantType: tenant.tenantType,
            error: "Failed to fetch reports for this organization",
          });
        }
      }
      
      const timestamp = new Date().toISOString().split('T')[0];
      
      if (format === 'pdf') {
        const filename = `xero-reports-${timestamp}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        const doc = new PDFDocument({ margin: 50 });
        doc.pipe(res);
        
        doc.fontSize(20).text('Xero Multi-Tenant Reports', { align: 'center' });
        doc.fontSize(12).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
        doc.fontSize(12).text(`Total Organizations: ${tenants.length}`, { align: 'center' });
        doc.moveDown(2);
        
        allReports.forEach((report: any, index: number) => {
          if (index > 0) {
            doc.addPage();
          }
          
          doc.fontSize(16).text(report.tenantName, { underline: true });
          doc.fontSize(10).text(`Type: ${report.tenantType}`);
          doc.fontSize(10).text(`Tenant ID: ${report.tenantId}`);
          doc.moveDown();
          
          if (report.error) {
            doc.fontSize(12).fillColor('red').text(`Error: ${report.error}`).fillColor('black');
          } else {
            doc.fontSize(14).fillColor('black').text('Financial Summary', { underline: true });
            doc.fontSize(10).text(`Report Date: ${report.profitLoss?.reportDate || 'N/A'}`);
            doc.moveDown();
            
            if (report.financialData) {
              doc.fontSize(12).fillColor('blue').text('Key Metrics:', { underline: true }).fillColor('black');
              doc.fontSize(10).text(`Revenue:        $${report.financialData.revenue}`);
              doc.fontSize(10).text(`Gross Profit:   $${report.financialData.grossProfit}`);
              doc.fontSize(10).text(`Expenses:       $${report.financialData.expenses}`);
              doc.fontSize(10).text(`Net Profit:     $${report.financialData.netProfit}`);
            }
            doc.moveDown();
            
            doc.fontSize(10).fillColor('gray').text('Balance Sheet:', { underline: true }).fillColor('black');
            doc.fontSize(9).text(`Report Date: ${report.balanceSheet?.reportDate || 'N/A'}`);
          }
        });
        
        doc.end();
        console.log("[API] Sending PDF file:", filename);
        
      } else if (format === 'excel') {
        const filename = `xero-reports-${timestamp}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Xero Integration Demo';
        workbook.created = new Date();
        
        const summarySheet = workbook.addWorksheet('Summary');
        summarySheet.columns = [
          { header: 'Organization', key: 'org', width: 30 },
          { header: 'Type', key: 'type', width: 15 },
          { header: 'Revenue', key: 'revenue', width: 15 },
          { header: 'Gross Profit', key: 'grossProfit', width: 15 },
          { header: 'Expenses', key: 'expenses', width: 15 },
          { header: 'Net Profit', key: 'netProfit', width: 15 },
          { header: 'Status', key: 'status', width: 15 },
        ];
        
        summarySheet.getRow(1).font = { bold: true };
        
        allReports.forEach((report: any) => {
          summarySheet.addRow({
            org: report.tenantName,
            type: report.tenantType,
            revenue: report.financialData?.revenue || '0.00',
            grossProfit: report.financialData?.grossProfit || '0.00',
            expenses: report.financialData?.expenses || '0.00',
            netProfit: report.financialData?.netProfit || '0.00',
            status: report.error ? 'Error' : 'Success',
          });
        });
        
        allReports.forEach((report: any) => {
          if (!report.error) {
            const sheetName = report.tenantName.substring(0, 31);
            const sheet = workbook.addWorksheet(sheetName);
            
            sheet.addRow(['Organization Report']);
            sheet.addRow(['Organization:', report.tenantName]);
            sheet.addRow(['Type:', report.tenantType]);
            sheet.addRow(['Report Date:', report.profitLoss?.reportDate || 'N/A']);
            sheet.addRow(['Generated:', new Date().toLocaleString()]);
            sheet.addRow([]);
            
            sheet.addRow(['Financial Summary']);
            sheet.addRow(['Metric', 'Amount']);
            sheet.addRow(['Revenue', report.financialData?.revenue || '0.00']);
            sheet.addRow(['Gross Profit', report.financialData?.grossProfit || '0.00']);
            sheet.addRow(['Total Expenses', report.financialData?.expenses || '0.00']);
            sheet.addRow(['Net Profit', report.financialData?.netProfit || '0.00']);
            sheet.addRow([]);
            
            sheet.addRow(['Balance Sheet']);
            sheet.addRow(['Report Date:', report.balanceSheet?.reportDate || 'N/A']);
            
            sheet.getRow(1).font = { bold: true, size: 14 };
            sheet.getRow(7).font = { bold: true, size: 12 };
            sheet.getRow(8).font = { bold: true };
            sheet.getRow(14).font = { bold: true, size: 12 };
            
            sheet.getColumn(1).width = 20;
            sheet.getColumn(2).width = 15;
          }
        });
        
        await workbook.xlsx.write(res);
        res.end();
        console.log("[API] Sending Excel file:", filename);
        
      } else {
        const filename = `xero-reports-${timestamp}.json`;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        const downloadData = {
          generatedAt: new Date().toISOString(),
          totalOrganizations: tenants.length,
          reports: allReports,
        };
        
        console.log("[API] Sending JSON file:", filename);
        res.json(downloadData);
      }
    } catch (error) {
      console.error("[API] Error in download-reports:", error);
      res.status(500).json({ error: "Failed to download reports" });
    }
  });

  app.use("/excel-addin", express.static(path.join(process.cwd(), "excel-addin")));

  app.get("/excel/taskpane", (_req, res) => {
    res.sendFile(path.join(process.cwd(), "excel-addin", "public", "taskpane.html"));
  });

  app.get("/excel/dialog", (_req, res) => {
    res.sendFile(path.join(process.cwd(), "excel-addin", "public", "dialog.html"));
  });

  app.get("/excel/manifest.xml", (_req, res) => {
    res.sendFile(path.join(process.cwd(), "excel-addin", "manifest.xml"));
  });

  const httpServer = createServer(app);
  return httpServer;
}
