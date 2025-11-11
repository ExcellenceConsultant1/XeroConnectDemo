# Xero Integration Demo

## Overview

This is a Node.js web application that demonstrates OAuth2 integration with the Xero Accounting API. The application allows users to authenticate with Xero and retrieve accounting data including invoices, general ledger accounts, and financial reports (Profit & Loss, Balance Sheet) from all connected organizations. It features persistent token storage in PostgreSQL and intelligent financial data parsing to extract key metrics like Revenue, Gross Profit, Expenses, and Net Profit.

The application uses a full-stack TypeScript architecture with Express on the backend and React on the frontend, featuring a clean and minimal UI optimized for displaying financial data. Reports can be downloaded in multiple formats (JSON, PDF, Excel) with actual financial values.

**Excel Web Add-in Integration**: Includes a complete Excel Web Add-in (`excel-addin/`) that adds a custom "Xero" ribbon tab in Excel, allowing users to import General Ledger data directly into spreadsheets through an interactive company selection dialog.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18+ with TypeScript and Vite as the build tool

**UI Component Library**: Radix UI primitives with shadcn/ui design system
- Extensive use of Radix UI components (@radix-ui/react-*) for accessible, unstyled primitives
- Custom-styled components following the New York variant of shadcn/ui
- Component configuration managed via `components.json`

**Styling**: Tailwind CSS with utility-first approach
- Custom design tokens defined in CSS variables for theming
- Responsive design with mobile breakpoint at 768px
- Custom color system using HSL values with alpha channel support
- Typography using system font stack with Inter as primary font

**State Management**: TanStack Query (React Query) v5
- Centralized query client configuration in `client/src/lib/queryClient.ts`
- Custom fetch wrapper with automatic error handling
- Query invalidation strategy for data synchronization after mutations
- Infinite stale time for data caching

**Routing**: Wouter for lightweight client-side routing

**Design Philosophy**: 
- Developer testing tool prioritizing information hierarchy and data readability
- Card-based layouts for data display
- Minimal hero sections, focused on functionality
- Color-coded status badges (green for paid, yellow for pending)
- Clean spacing system using Tailwind units (4, 6, 8)

### Backend Architecture

**Runtime**: Node.js with TypeScript (ESM modules)

**Web Framework**: Express.js
- Custom middleware for request logging with duration tracking
- JSON body parsing with raw body preservation for webhooks
- API routes prefixed with `/api`

**Development Server**: Vite integration for HMR and SSR
- Custom Vite setup with middleware mode
- Template rendering for React hydration
- Automatic process exit on Vite errors

**Build Process**: 
- Frontend: Vite build to `dist/public`
- Backend: esbuild for server bundle to `dist/index.js`
- Platform: Node with external packages, ESM format

**Storage Architecture**: PostgreSQL with Drizzle ORM
- Custom storage interface (`IStorage`) with database implementation (`DbStorage`)
- User storage with UUID generation
- OAuth token persistence in PostgreSQL for production-ready authentication
- Automatic token refresh with database updates

### Authentication & Authorization

**OAuth2 Flow**: Xero API integration using xero-node SDK
- Client credentials stored as environment variables (XERO_CLIENT_ID, XERO_CLIENT_SECRET, XERO_REDIRECT_URI)
- Authorization code flow with token exchange
- Token refresh mechanism with 60-second buffer before expiration
- **Persistent token storage in PostgreSQL** - tokens survive server restarts
- Automatic token refresh updates database with new tokens
- Required scopes: accounting.transactions.read, accounting.contacts.read, accounting.settings.read, accounting.reports.read

**Security Considerations**:
- OAuth tokens persisted in encrypted PostgreSQL database (Neon serverless)
- Automatic token refresh ensures uninterrupted API access
- WebSocket configuration for Neon database using ws package
- Environment-based credential management

### Data Storage

**ORM**: Drizzle ORM with PostgreSQL dialect
- Schema definition in `shared/schema.ts`
- Migration configuration pointing to Neon serverless PostgreSQL
- Database connection via `@neondatabase/serverless`

**Database Schema**:
- `users` table: UUID primary keys, username, and password fields
- `xero_tokens` table: OAuth token persistence (access_token, refresh_token, expires_at)
- Zod validation schemas generated from Drizzle schemas
- WebSocket support configured for Neon serverless database

### API Structure

**REST Endpoints**:
- `GET /api/status` - Returns OAuth connection status (checks database for tokens)
- `GET /api/connect` - Initiates OAuth authorization flow
- `GET /api/callback` - OAuth callback handler for token exchange and database storage
- `POST /api/disconnect` - Clears stored tokens from database
- `GET /api/invoices` - Fetches first 5 invoices (requires authentication)
- `GET /api/gl` - Fetches general ledger accounts (requires authentication)
- `GET /api/xero/general-ledger?company_id={id}` - Fetches GL entries for specific company (used by Excel add-in)
- `GET /api/reports/profit-loss` - Fetches Profit & Loss report for first organization
- `GET /api/reports/balance-sheet` - Fetches Balance Sheet report for first organization
- `GET /api/connections` - Lists all connected Xero organizations
- `GET /api/fetch-all-reports` - Fetches P&L and Balance Sheet for ALL organizations with parsed financial data
- `GET /api/download-reports?format={json|pdf|excel}` - Downloads multi-organization reports with actual financial values

**Excel Add-in Endpoints**:
- `GET /excel/taskpane` - Serves Excel add-in task pane HTML
- `GET /excel/dialog` - Serves company selection dialog HTML
- `GET /excel/manifest.xml` - Serves Excel add-in manifest for sideloading
- Static assets served at `/excel-addin/*`

**Error Handling**:
- Automatic token refresh on expiration
- Centralized error responses through query client
- HTTP status code validation with descriptive error messages

## External Dependencies

### Third-Party APIs

**Xero Accounting API**:
- OAuth2 authentication via `xero-node` SDK
- Accounting data access (invoices, GL accounts, reports)
- Tenant-based multi-organization support
- Requires developer account and app registration at developer.xero.com

### Database Services

**Neon PostgreSQL** (via `@neondatabase/serverless`):
- Serverless PostgreSQL database
- Connection string required via DATABASE_URL environment variable
- Used with Drizzle ORM for data persistence

### UI Component Libraries

**Radix UI**: Comprehensive set of unstyled, accessible component primitives
- Dialog, Dropdown, Popover, Toast, Tooltip, and 20+ other components
- Full keyboard navigation and ARIA support

**Additional UI Dependencies**:
- `class-variance-authority` - Component variant management
- `tailwind-merge` + `clsx` - CSS class merging utilities
- `cmdk` - Command palette component
- `embla-carousel-react` - Carousel functionality
- `react-day-picker` - Date picker component
- `recharts` - Charting library (configured but not actively used in current implementation)
- `vaul` - Drawer component
- `lucide-react` - Icon library

### Development Tools

**Replit-specific plugins**:
- `@replit/vite-plugin-runtime-error-modal` - Error overlay
- `@replit/vite-plugin-cartographer` - Development tooling
- `@replit/vite-plugin-dev-banner` - Development banner

### Form Management

**React Hook Form ecosystem**:
- `react-hook-form` - Form state management
- `@hookform/resolvers` - Validation resolvers
- `zod` - Schema validation
- `drizzle-zod` - Drizzle schema to Zod conversion

### Environment Configuration

**Required Environment Variables**:
- `XERO_CLIENT_ID` - Xero OAuth client identifier
- `XERO_CLIENT_SECRET` - Xero OAuth client secret
- `XERO_REDIRECT_URI` - OAuth callback URL (format: `https://<repl-url>/callback`)
- `DATABASE_URL` - PostgreSQL connection string for Neon database