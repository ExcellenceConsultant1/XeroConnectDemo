# Xero Integration Demo - Design Guidelines

## Design Approach
**Design System**: Tailwind-inspired utility-first approach with clean, functional aesthetics
**Rationale**: This is a developer testing tool requiring clarity, efficiency, and data readability over visual flair. The design prioritizes information hierarchy and usability.

## Core Design Elements

### Typography
- **Primary Font**: Inter or system font stack (font-sans)
- **Hierarchy**:
  - Page title: text-3xl font-bold
  - Section headers: text-xl font-semibold
  - Data labels: text-sm font-medium text-gray-600
  - Data values: text-base font-normal

### Layout System
**Spacing primitives**: Tailwind units of 4, 6, and 8 (e.g., p-4, mb-6, space-y-8)
- Page container: max-w-4xl mx-auto with px-6 py-8
- Section spacing: mb-8 between major sections
- Card padding: p-6
- List item spacing: space-y-4

### Component Library

**Main Page Structure**:
- Header: Fixed positioning with app title and Xero branding reference
- Content area: Single centered column, no hero section
- Connection button: Prominent placement when not authenticated
- Data display: Card-based layout after authentication

**Connect Button**:
- Large, centered button (px-8 py-4)
- Background with Xero brand color suggestion (#13B5EA)
- Rounded corners (rounded-lg)
- Shadow for depth (shadow-lg)
- Loading state with spinner when OAuth flow initiates

**Data Display Cards**:
- White background with subtle border (border border-gray-200)
- Rounded corners (rounded-lg)
- Shadow for depth (shadow-sm)
- Two-column layout for invoice details (grid grid-cols-2 gap-4)

**Invoice List**:
- Each invoice in its own card
- Display: Invoice number, date, contact name, amount, status
- Status badges with color coding (paid: green-100/green-800, pending: yellow-100/yellow-800)
- Compact table format for General Ledger data with alternating row colors

**Authentication States**:
- Pre-connection: Centered call-to-action with brief description
- Loading: Spinner with "Authenticating..." message
- Connected: Success message with data display below
- Error: Red alert banner with error details

**Console Display** (Optional debugging section):
- Collapsible section showing last API call logs
- Monospace font for technical data
- Max height with scroll (max-h-64 overflow-y-auto)

### Visual Hierarchy
- Page title at top with subtle bottom border
- Connection status indicator (connected/disconnected badge)
- Primary action (Connect button) visually dominant when not connected
- Data tables/cards secondary in visual weight
- Clear separation between different data sections (invoices vs GL)

### Responsive Behavior
- Desktop (lg): Two-column grid for invoice details
- Tablet/Mobile: Stack to single column
- All data remains readable at mobile widths

### No Animations
Keep interactions instant and functional - no unnecessary transitions or animations that could interfere with testing workflow.

---

**Images**: None required. This is a data-focused testing interface without hero imagery.