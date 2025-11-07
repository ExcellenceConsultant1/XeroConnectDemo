import type { Express } from "express";
import { createServer, type Server } from "http";
import { XeroClient } from "xero-node";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { storage } from "./storage";

const xero = new XeroClient({
  clientId: process.env.XERO_CLIENT_ID || "",
  clientSecret: process.env.XERO_CLIENT_SECRET || "",
  redirectUris: [process.env.XERO_REDIRECT_URI || ""],
  scopes: ["accounting.transactions.read", "accounting.contacts.read", "accounting.settings.read", "accounting.reports.read"],
});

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
      await xero.setTokenSet(newTokenSet);
      console.log("[Auth] Token refreshed successfully and saved to database");
    } catch (error) {
      console.error("[Auth] Failed to refresh token:", error);
      await storage.clearXeroTokens();
      throw new Error("Token refresh failed");
    }
  } else {
    await xero.setTokenSet(tokenSet);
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
          
          allReports.push({
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
            tenantType: tenant.tenantType,
            profitLoss: plResponse.body.reports?.[0] || null,
            balanceSheet: bsResponse.body.reports?.[0] || null,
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
          
          allReports.push({
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
            tenantType: tenant.tenantType,
            profitLoss: plResponse.body.reports?.[0] || null,
            balanceSheet: bsResponse.body.reports?.[0] || null,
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
            doc.fontSize(14).fillColor('black').text('Profit & Loss Report', { underline: true });
            doc.fontSize(10).text(`Report Date: ${report.profitLoss?.reportDate || 'N/A'}`);
            doc.fontSize(10).text(`Report Name: ${report.profitLoss?.reportName || 'N/A'}`);
            if (report.profitLoss?.rows) {
              doc.fontSize(10).text(`Sections: ${report.profitLoss.rows.length}`);
            }
            doc.moveDown();
            
            doc.fontSize(14).text('Balance Sheet Report', { underline: true });
            doc.fontSize(10).text(`Report Date: ${report.balanceSheet?.reportDate || 'N/A'}`);
            doc.fontSize(10).text(`Report Name: ${report.balanceSheet?.reportName || 'N/A'}`);
            if (report.balanceSheet?.rows) {
              doc.fontSize(10).text(`Sections: ${report.balanceSheet.rows.length}`);
            }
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
          { header: 'Type', key: 'type', width: 20 },
          { header: 'Tenant ID', key: 'tenantId', width: 40 },
          { header: 'Status', key: 'status', width: 15 },
        ];
        
        summarySheet.getRow(1).font = { bold: true };
        
        allReports.forEach((report: any) => {
          summarySheet.addRow({
            org: report.tenantName,
            type: report.tenantType,
            tenantId: report.tenantId,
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
            sheet.addRow(['Generated:', new Date().toLocaleString()]);
            sheet.addRow([]);
            
            sheet.addRow(['Profit & Loss Report']);
            sheet.addRow(['Report Date:', report.profitLoss?.reportDate || 'N/A']);
            sheet.addRow(['Report Name:', report.profitLoss?.reportName || 'N/A']);
            if (report.profitLoss?.rows) {
              sheet.addRow(['Sections:', report.profitLoss.rows.length]);
            }
            sheet.addRow([]);
            
            sheet.addRow(['Balance Sheet Report']);
            sheet.addRow(['Report Date:', report.balanceSheet?.reportDate || 'N/A']);
            sheet.addRow(['Report Name:', report.balanceSheet?.reportName || 'N/A']);
            if (report.balanceSheet?.rows) {
              sheet.addRow(['Sections:', report.balanceSheet.rows.length]);
            }
            
            sheet.getRow(1).font = { bold: true, size: 14 };
            sheet.getRow(6).font = { bold: true };
            sheet.getRow(11).font = { bold: true };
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

  const httpServer = createServer(app);
  return httpServer;
}
