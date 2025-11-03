# Xero Integration Demo

## Overview

This is a Node.js web application that demonstrates OAuth2 integration with the Xero Accounting API. The application allows users to authenticate with Xero and retrieve accounting data including invoices and general ledger accounts. It's built as a developer testing tool with a focus on clarity and functional design over visual complexity.

The application uses a full-stack TypeScript architecture with Express on the backend and React on the frontend, featuring a clean and minimal UI optimized for displaying financial data.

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

**Session Management**: In-memory storage pattern
- Custom storage interface (`IStorage`) with memory implementation
- User storage with UUID generation
- Token storage for OAuth (in-memory, non-persistent)

### Authentication & Authorization

**OAuth2 Flow**: Xero API integration using xero-node SDK
- Client credentials stored as environment variables (XERO_CLIENT_ID, XERO_CLIENT_SECRET, XERO_REDIRECT_URI)
- Authorization code flow with token exchange
- Token refresh mechanism with 60-second buffer before expiration
- In-memory token storage (tokens lost on server restart)
- Required scopes: accounting.transactions.read, accounting.contacts.read, accounting.settings.read, accounting.reports.read

**Security Considerations**:
- Tokens stored in-memory (suitable for development/testing, not production)
- No persistent session storage
- Environment-based credential management

### Data Storage

**ORM**: Drizzle ORM with PostgreSQL dialect
- Schema definition in `shared/schema.ts`
- Migration configuration pointing to Neon serverless PostgreSQL
- Database connection via `@neondatabase/serverless`

**Database Schema**:
- Users table with UUID primary keys, username, and password fields
- Zod validation schemas generated from Drizzle schemas

**Note**: While Drizzle and PostgreSQL are configured, the current Xero integration primarily uses in-memory storage for OAuth tokens and may not fully utilize the database layer.

### API Structure

**REST Endpoints**:
- `GET /api/status` - Returns OAuth connection status
- `GET /api/connect` - Initiates OAuth authorization flow
- `GET /api/callback` - OAuth callback handler for token exchange
- `POST /api/disconnect` - Clears stored tokens and tenant information
- `GET /api/invoices` - Fetches first 5 invoices (requires authentication)
- `GET /api/gl` - Fetches general ledger accounts (requires authentication)
- Additional report endpoints referenced in frontend code (profit-loss, balance-sheet, connections, fetch-all-reports)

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