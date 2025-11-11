# Xero Import - Excel Web Add-in

This is a complete Excel Web Add-in that connects to the Xero-integrated web application to import General Ledger data directly into Excel.

## Features

- **Custom "Xero" Tab**: Adds a custom ribbon tab in Excel with an "Import Xero GL" button
- **Company Selection Dialog**: Interactive dialog for selecting connected Xero organizations
- **General Ledger Import**: Fetches and inserts GL data with columns: Date, Account, Debit, Credit, Description
- **Modern Office.js**: Uses Office.js v1.5+ with async/await and Dialog API
- **Production Ready**: Works with HTTPS URLs and OAuth2 authentication

## Project Structure

```
excel-addin/
├── manifest.xml              # Excel add-in manifest (required for sideloading)
├── public/
│   ├── taskpane.html        # Main task pane UI
│   ├── taskpane.js          # Task pane logic (Dialog API, Excel integration)
│   ├── dialog.html          # Company selection dialog UI
│   └── dialog.js            # Dialog logic (messageParent communication)
└── README.md                # This file
```

## Prerequisites

1. **Excel Application**: Excel Desktop (Windows/Mac) or Excel Online
2. **HTTPS Connection**: The web app must be served over HTTPS (Replit provides this automatically)
3. **Xero Authentication**: Must be connected to at least one Xero organization through the main web app

## Installation & Setup

### Step 1: Update Manifest with Your Replit URL

1. Open `manifest.xml` in a text editor
2. Replace all instances of `YOUR_REPLIT_URL` with your actual Replit URL (e.g., `https://your-repl-name.repl.co`)
3. There are 3 locations to update:
   - Line 35: `<SourceLocation DefaultValue="https://YOUR_REPLIT_URL/excel/taskpane" />`
   - Line 83: `<bt:Url id="Taskpane.Url" DefaultValue="https://YOUR_REPLIT_URL/excel/taskpane"/>`
   - Line 84: `<bt:Url id="GetStarted.LearnMoreUrl" DefaultValue="https://www.xero.com"/>`

### Step 2: Sideload the Add-in

#### Excel Desktop (Windows)

1. Open Excel
2. Go to **Insert** tab → **Get Add-ins** → **My Add-ins**
3. Click **Upload My Add-in**
4. Browse and select the `manifest.xml` file
5. Click **Upload**

#### Excel Desktop (Mac)

1. Open Excel
2. Go to **Insert** tab → **Add-ins**
3. Select **My Add-ins** dropdown → **Add from file...**
4. Browse and select the `manifest.xml` file
5. Click **Open**

#### Excel Online

1. Open Excel Online (office.com)
2. Go to **Insert** tab → **Add-ins** → **More Add-ins**
3. Select **MY ADD-INS** tab
4. Click **Upload My Add-in**
5. Browse and select the `manifest.xml` file
6. Click **Upload**

### Step 3: Connect to Xero (if not already connected)

1. Open the main web application in your browser
2. Click **Connect to Xero**
3. Authorize at least one Xero organization
4. You should see your connected organizations listed

## Usage

### Importing General Ledger Data

1. **Open Excel** and create a new workbook or open an existing one
2. **Click the "Xero" tab** in the Excel ribbon (you should see a custom "Xero" tab appear)
3. **Click "Import Xero GL"** button - This opens the task pane on the right side
4. **Click "Select Xero Company"** - A dialog will appear showing your connected organizations
5. **Select a company** from the list and click **Confirm Selection**
6. **Click "Import General Ledger"** - The add-in will:
   - Fetch GL data from the selected Xero organization
   - Insert data into the active worksheet starting at cell A1
   - Format the header row with bold text and blue background
   - Auto-fit all columns for readability

### Expected Output

The add-in creates a formatted table with the following structure:

| Date       | Account          | Debit    | Credit   | Description              |
|------------|------------------|----------|----------|--------------------------|
| 1/15/2024  | Sales Revenue    |          | 5000.00  | Monthly sales            |
| 1/15/2024  | Cash in Bank     | 5000.00  |          | Monthly sales            |
| 1/20/2024  | Office Expenses  | 350.00   |          | Office supplies purchase |

## API Endpoints

The add-in uses the following backend endpoints:

- **GET /api/connections** - Lists all connected Xero organizations
- **GET /api/xero/general-ledger?company_id={tenantId}** - Fetches GL entries for a specific company

## Technical Details

### Office.js Requirements

- **Excel API**: v1.5+ (for worksheet manipulation)
- **Dialog API**: v1.1+ (for company selection dialog)
- **Permissions**: ReadWriteDocument (allows reading and writing to the workbook)

### Dialog Communication Flow

1. Task pane opens dialog using `Office.context.ui.displayDialogAsync()`
2. Dialog loads `/excel/dialog` endpoint
3. Dialog fetches companies from `/api/connections`
4. User selects a company
5. Dialog sends selection back using `Office.context.ui.messageParent()`
6. Task pane receives message and enables import button

### Excel Data Insertion

The add-in uses `Excel.run()` to:
- Get the active worksheet
- Write header row with formatting
- Insert data rows from API response
- Auto-fit columns for better readability

## Troubleshooting

### Add-in doesn't appear in ribbon

- **Solution**: Close and reopen Excel, then check Insert → My Add-ins to verify the add-in is loaded
- **Check**: Ensure manifest.xml has correct URLs (no placeholder text)

### Dialog fails to open

- **Solution**: Check browser console for errors
- **Verify**: Web app is accessible over HTTPS
- **Check**: CORS settings allow requests from Excel

### "Company not found" error

- **Solution**: Ensure you're connected to Xero through the main web app first
- **Verify**: Visit the web app and connect at least one organization
- **Check**: Token hasn't expired (reconnect if needed)

### No data appears in Excel

- **Solution**: Check that the selected Xero organization has manual journal entries
- **Verify**: API endpoint `/api/xero/general-ledger` returns data
- **Check**: Excel doesn't have protected/locked cells at the insertion point

## Development Notes

### Local Testing

The add-in requires HTTPS even for local development. Replit provides this automatically, but for local development:

1. Use `mkcert` to generate local SSL certificates
2. Configure your server to use HTTPS on localhost
3. Update manifest.xml with `https://localhost:PORT` URLs

### Debugging

- **Excel Desktop**: Use browser dev tools by right-clicking in task pane → Inspect
- **Excel Online**: Press F12 to open browser dev tools
- **Logs**: Check server logs for API errors

### Customization

To customize the add-in:

1. **Change ribbon button text**: Edit `manifest.xml` → `<bt:ShortStrings>` section
2. **Modify UI styling**: Edit CSS in `taskpane.html` and `dialog.html`
3. **Add more data columns**: Update `taskpane.js` Excel insertion logic
4. **Fetch different Xero data**: Modify backend API endpoint

## Support

For issues or questions:
- Check the main web app is running and connected to Xero
- Review the server logs for API errors
- Ensure Excel version supports Office.js v1.5+

## References

- [Office Add-ins Documentation](https://learn.microsoft.com/en-us/office/dev/add-ins/)
- [Excel JavaScript API](https://learn.microsoft.com/en-us/javascript/api/excel)
- [Dialog API Guide](https://learn.microsoft.com/en-us/office/dev/add-ins/develop/dialog-api-in-office-add-ins)
- [Xero API Documentation](https://developer.xero.com/documentation/)
