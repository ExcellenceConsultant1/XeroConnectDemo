# Xero Integration Demo

A simple Node.js + Express web application for testing Xero API OAuth2 connection.

## Features

- OAuth2 authentication with Xero
- Display first 5 invoices from Xero Accounting API
- Display general ledger accounts
- Clean, minimal UI for testing purposes

## Setup Instructions

### 1. Get Xero API Credentials

1. Go to [Xero Developer Portal](https://developer.xero.com/myapps)
2. Create a new app or select an existing one
3. Note down your:
   - **Client ID**
   - **Client Secret**
4. Set the Redirect URI to: `https://<your-repl-url>/callback`
   - Find your Repl URL in the preview pane at the top
   - Example: `https://xero-demo.johnsmith.replit.dev/callback`

### 2. Add Credentials to Replit

Click on the "Secrets" tool in Replit (lock icon in the sidebar) and add:

- `XERO_CLIENT_ID` - Your Xero app's Client ID
- `XERO_CLIENT_SECRET` - Your Xero app's Client Secret  
- `XERO_REDIRECT_URI` - Your callback URL (format: `https://<your-repl-url>/callback`)

### 3. Run the Application

The app will automatically start when you run the Repl. Click the "Connect to Xero" button to authenticate.

## API Routes

- `GET /api/connect` - Initiates OAuth flow and redirects to Xero
- `GET /api/callback` - Handles OAuth callback and token exchange
- `GET /api/status` - Check connection status
- `GET /api/invoices` - Fetch first 5 invoices
- `GET /api/gl` - Fetch general ledger accounts

## Tech Stack

- **Backend**: Node.js, Express, xero-node SDK
- **Frontend**: React, TypeScript, Tailwind CSS
- **Authentication**: OAuth2 (in-memory token storage)

## Notes

- Tokens are stored in memory only (for testing purposes)
- Console logs show authentication flow and API calls
- The app requires HTTPS (provided by Replit)
