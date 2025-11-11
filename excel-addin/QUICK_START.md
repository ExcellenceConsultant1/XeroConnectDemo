# Quick Start Guide - Xero Import Excel Add-in

## 🚀 Ready to Use!

Your Excel Web Add-in is fully configured and ready to import Xero General Ledger data into Excel!

## ✅ What's Included

- ✨ Custom "Xero" tab in Excel ribbon
- 📊 Import General Ledger button
- 🏢 Interactive company selection dialog
- 📋 Formatted data with Date, Account, Debit, Credit, Description columns
- 🔐 Secure OAuth2 authentication (reuses your existing Xero connection)

## 📥 Installation (3 Steps)

### 1. Download the Manifest

The manifest file is ready at:
```
excel-addin/manifest.xml
```

### 2. Sideload into Excel

**Excel Desktop (Windows):**
1. Open Excel
2. Go to **Insert** → **Get Add-ins** → **My Add-ins**
3. Click **Upload My Add-in**
4. Select `manifest.xml`

**Excel Desktop (Mac):**
1. Open Excel
2. Go to **Insert** → **Add-ins** → **My Add-ins** → **Add from file...**
3. Select `manifest.xml`

**Excel Online:**
1. Open Excel at office.com
2. Go to **Insert** → **Add-ins** → **More Add-ins**
3. Click **MY ADD-INS** → **Upload My Add-in**
4. Select `manifest.xml`

### 3. Connect to Xero (if not already connected)

Before using the add-in, make sure you're connected to at least one Xero organization:

1. Visit your web app: https://2b7655dd-ad60-4cd1-abbf-8e996586d7b0-00-st2rjjh3983i.picard.replit.dev
2. Click **Connect to Xero**
3. Authorize your organization(s)

## 🎯 Usage

1. **Open Excel** and look for the new **"Xero"** tab in the ribbon
2. **Click "Import Xero GL"** - Opens the task pane
3. **Click "Select Xero Company"** - Opens a dialog with your organizations
4. **Select your company** and click **Confirm**
5. **Click "Import General Ledger"** - Data appears in your worksheet!

## 📊 Expected Output

The add-in creates a formatted table:

```
┌────────────┬──────────────────┬──────────┬──────────┬─────────────────────┐
│ Date       │ Account          │ Debit    │ Credit   │ Description         │
├────────────┼──────────────────┼──────────┼──────────┼─────────────────────┤
│ 1/15/2024  │ Sales Revenue    │          │ 5000.00  │ Monthly sales       │
│ 1/15/2024  │ Cash in Bank     │ 5000.00  │          │ Monthly sales       │
│ 1/20/2024  │ Office Expenses  │ 350.00   │          │ Office supplies     │
└────────────┴──────────────────┴──────────┴──────────┴─────────────────────┘
```

## 🔧 Troubleshooting

### Add-in doesn't appear
- Close and reopen Excel
- Check **Insert** → **My Add-ins** to verify it's loaded

### "Company not found" error
- Ensure you're connected to Xero through the web app first
- Visit the web app and connect at least one organization

### No data appears
- Verify the selected organization has manual journal entries in Xero
- Check that the worksheet isn't protected

## 📚 Full Documentation

For detailed information, see:
- [Full README](README.md) - Complete documentation
- [Replit Project Docs](../replit.md) - Overall project architecture

## 🎉 That's It!

You're ready to import Xero data directly into Excel. Enjoy seamless integration between your accounting system and spreadsheets!

---

**Need Help?**
- Check the [Full README](README.md) for troubleshooting tips
- Review server logs if API calls fail
- Ensure your Excel version supports Office.js v1.5+
