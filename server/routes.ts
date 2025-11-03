import type { Express } from "express";
import { createServer, type Server } from "http";
import { XeroClient } from "xero-node";

let tokenSet: any = null;
let tenantId: string | null = null;

const xero = new XeroClient({
  clientId: process.env.XERO_CLIENT_ID || "",
  clientSecret: process.env.XERO_CLIENT_SECRET || "",
  redirectUris: [process.env.XERO_REDIRECT_URI || ""],
  scopes: ["accounting.transactions.read", "accounting.contacts.read", "accounting.settings.read", "accounting.reports.read"],
});

async function ensureValidToken() {
  if (!tokenSet) {
    throw new Error("Not authenticated");
  }

  const expiresAtSeconds = tokenSet.expires_at;
  const nowMillis = Date.now();
  const bufferMillis = 60000;
  
  if (expiresAtSeconds && nowMillis >= (expiresAtSeconds * 1000 - bufferMillis)) {
    console.log("[Auth] Token expired or expiring soon, refreshing...");
    try {
      tokenSet = await xero.refreshToken();
      console.log("[Auth] Token refreshed successfully");
    } catch (error) {
      console.error("[Auth] Failed to refresh token:", error);
      tokenSet = null;
      tenantId = null;
      throw new Error("Token refresh failed");
    }
  }
  
  await xero.setTokenSet(tokenSet);
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  app.get("/api/status", (req, res) => {
    res.json({ connected: !!tokenSet });
  });

  app.post("/api/disconnect", (req, res) => {
    console.log("[Auth] Disconnecting from Xero");
    tokenSet = null;
    tenantId = null;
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

      tokenSet = await xero.apiCallback(fullUrl);
      console.log("[Auth] Token received successfully");
      
      await xero.updateTenants();
      const tenants = xero.tenants;
      
      if (tenants && tenants.length > 0) {
        tenantId = tenants[0].tenantId;
        console.log("[Auth] Tenant ID:", tenantId);
      }

      res.redirect("/");
    } catch (error) {
      console.error("[Auth] Callback error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.get("/api/invoices", async (req, res) => {
    try {
      if (!tokenSet || !tenantId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log("[API] Fetching invoices");
      await ensureValidToken();
      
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
      if (!tokenSet || !tenantId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log("[API] Fetching general ledger accounts");
      await ensureValidToken();
      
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
      if (!tokenSet || !tenantId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log("[API] Fetching Profit & Loss report");
      await ensureValidToken();
      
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
      if (!tokenSet || !tenantId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log("[API] Fetching Balance Sheet report");
      await ensureValidToken();
      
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
      if (!tokenSet) {
        return res.status(401).json({ error: "Not authenticated" });
      }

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
      if (!tokenSet) {
        return res.status(401).json({ error: "Not authenticated" });
      }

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
      if (!tokenSet) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log("[API] Downloading reports for all connected organizations");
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
      const filename = `xero-reports-${timestamp}.json`;
      
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      const downloadData = {
        generatedAt: new Date().toISOString(),
        totalOrganizations: tenants.length,
        reports: allReports,
      };
      
      console.log("[API] Sending download file:", filename);
      res.json(downloadData);
    } catch (error) {
      console.error("[API] Error in download-reports:", error);
      res.status(500).json({ error: "Failed to download reports" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
