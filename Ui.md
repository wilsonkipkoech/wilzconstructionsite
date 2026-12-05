You are a senior Next.js frontend engineer and UI/UX architect working inside my existing application repository.

# Objective

Modernize the user interface of this existing Next.js application.

The application currently uses basic tables, forms, cards, filters, and page layouts. Upgrade these into polished, responsive, production-quality interfaces while preserving all existing business functionality.

This is an implementation task, not a design proposal.

Do not stop after auditing the application or giving recommendations. Inspect the codebase, create a practical implementation plan, and then make the required code changes.

# Design references

Use the following TailAdmin pages as visual and interaction references:

1. Dashboard and analytics pages:
   https://nextjs-demo.tailadmin.com/analytics

2. List and data-table pages:
   https://nextjs-demo.tailadmin.com/products-list

3. Create and edit forms:
   https://nextjs-demo.tailadmin.com/add-product

Use these pages for inspiration regarding:

- information hierarchy
- spacing
- typography
- card styling
- responsive grids
- table toolbars
- filters
- pagination
- status badges
- action menus
- form sections
- validation presentation
- loading states
- empty states
- light and dark themes

Do not blindly copy TailAdmin or reproduce its e-commerce terminology.

Adapt the visual patterns to the existing application's domain, workflows, terminology, colors, entities, and data.

Do not copy proprietary TailAdmin source code or assets. Recreate suitable patterns using the libraries and styling system already available in this repository.

# Core constraints

Preserve the existing:

- business logic
- routes and URLs
- API contracts
- server actions
- authentication
- authorization
- role-based access controls
- database integration
- validation rules
- error handling
- domain terminology
- workflows
- application state
- data-fetching behavior

Do not rewrite working backend or domain logic merely to support the new interface.

Do not replace working components unless replacing them provides a clear maintainability, accessibility, or usability improvement.

Do not introduce mock data into production pages.

Do not invent metrics, filters, statuses, fields, actions, or workflows that the application does not currently support.

# Phase 1: Inspect the existing application

Before changing code, inspect:

- package.json
- Next.js version
- React version
- TypeScript configuration
- app/ and pages/ directories
- root and nested layouts
- Tailwind CSS configuration
- global styles
- existing theme implementation
- sidebar and top navigation
- shared components
- existing UI component libraries
- icon libraries
- chart libraries
- form libraries
- validation libraries
- table libraries
- API clients
- server actions
- data-fetching patterns
- loading and error boundaries
- authentication and authorization checks

Identify which pages belong to these three layout categories:

1. Dashboard or overview pages
   Use the Analytics reference.

2. List, search, and records pages
   Use the Products List reference.

3. Create, edit, and detail forms
   Use the Add Product reference.

Before implementation, provide a concise audit containing:

- current frontend stack
- reusable components already available
- main UI inconsistencies
- pages to upgrade
- dependencies that can be reused
- any new dependency that is genuinely required
- implementation order
- risks to existing functionality

After the audit, proceed with implementation. Do not wait for additional approval unless a change would break an API contract, route, database schema, authentication flow, or critical workflow.

# Phase 2: Establish a reusable design system

Create or improve shared components instead of styling each page independently.

Use existing component conventions where possible.

The shared component set should include, where needed:

- AppShell
- Sidebar
- TopNavigation
- MobileNavigation
- PageHeader
- Breadcrumbs
- Card
- SectionCard
- StatCard
- Button
- IconButton
- Badge
- StatusBadge
- SearchInput
- FilterPopover or FilterDrawer
- DataTable
- DataTableToolbar
- DataTablePagination
- ColumnVisibilityMenu
- EmptyState
- ErrorState
- LoadingSkeleton
- FormSection
- FormField
- Input
- Textarea
- Select
- MultiSelect, if already required
- Checkbox
- RadioGroup
- Switch
- DatePicker, if already required
- FileUpload, if already required
- DropdownMenu
- ConfirmDialog
- Modal or Sheet
- Toast or Notification

Do not create a component that is not needed by the current application.

Use shared design tokens for:

- colors
- spacing
- typography
- radii
- shadows
- borders
- control heights
- focus rings
- transitions
- breakpoints
- table density
- chart colors

Avoid unexplained magic values and repeated one-off class combinations.

# Phase 3: Upgrade the application shell

Modernize the main layout using the TailAdmin visual language while retaining the application's identity.

The shell should include:

- responsive sidebar
- clear navigation groups
- active route highlighting
- collapsible desktop navigation where appropriate
- usable mobile navigation
- consistent page content width and padding
- modern top bar
- profile and account actions where already supported
- theme toggle if dark mode exists
- accessible keyboard focus states

Preserve the existing navigation structure and access-control rules.

Do not expose a navigation item to a user who is not authorized to access it.

# Phase 4: Upgrade dashboards

Use the Analytics reference for dashboard and overview pages.

Where supported by real application data, organize dashboards into:

1. Page header
   - breadcrumb
   - page title
   - short contextual description
   - date range or relevant page actions

2. KPI section
   - approximately three to six important metrics
   - metric label
   - primary value
   - relevant icon
   - optional trend or comparison period
   - optional supporting description

3. Analytics section
   - line, area, bar, or doughnut charts where appropriate
   - legends and accessible labels
   - meaningful tooltips
   - correct empty and loading states

4. Operational section
   - recent activity
   - latest records
   - status distribution
   - outstanding items
   - progress summaries
   - upcoming actions

Only show metrics and charts that can be computed accurately from existing application data.

Do not invent analytics just to fill the layout.

Keep aggregation on the server when processing large datasets. Do not load an entire table into the browser merely to calculate dashboard totals.

# Phase 5: Replace basic tables with modern data tables

Upgrade important list pages using the Products List reference.

The shared DataTable should support only the features required by each page, selected from:

- debounced search
- column sorting
- server-side pagination
- page-size selection
- filters
- status filters
- date-range filters
- row selection
- bulk actions
- column visibility
- row action menus
- export
- loading skeletons
- empty states
- error states
- retry action
- responsive behavior

Each list page should have a toolbar containing suitable actions such as:

- search
- filters
- export
- refresh
- add record

Only show actions supported by the application's business logic and the current user's permissions.

Use badges for statuses. Each badge must include readable text so that status is not communicated by color alone.

Place secondary row operations in an accessible dropdown menu. Examples include:

- View
- Edit
- Archive
- Delete

Do not add unsupported actions.

Destructive operations must:

- require confirmation
- clearly identify the affected record
- display a pending state
- prevent duplicate requests
- show success or failure feedback
- refresh or update the table correctly after completion

Preserve server-side pagination, sorting, and filtering for large datasets.

Do not retrieve the full dataset and implement fake client-side pagination.

Synchronize important search, filter, sort, and pagination state with URL query parameters where this improves navigation and shareability.

Use proper debouncing for text search and cancel or ignore stale requests.

# Phase 6: Modernize create and edit forms

Upgrade create and edit pages using the Add Product reference.

Do not leave complex forms as long vertical collections of basic inputs.

Group fields into logical FormSection cards based on the application's actual domain.

A typical structure should be:

- Page header and breadcrumbs
- General information
- Domain-specific configuration
- Status or availability
- Supporting information or attachments
- Form actions

Use the correct control for each data type:

- text input for short text
- textarea for longer text
- select or combobox for controlled options
- checkbox for independent boolean choices
- radio group for mutually exclusive choices
- switch for enabled or disabled state
- date picker for dates
- numeric input for quantities and amounts
- file upload only where attachments are supported

Every form must provide:

- visible labels
- required-field indicators
- useful descriptions where needed
- appropriate placeholders
- inline field validation
- accessible error messages
- disabled states
- submission progress
- server error handling
- success feedback
- cancel or back behavior
- duplicate-submission prevention

Preserve all existing validation and business rules.

Client-side validation should improve usability but must not replace server-side validation.

Map server validation errors back to the relevant fields when possible.

For edit pages:

- load existing values correctly
- distinguish initial loading from submission
- preserve unchanged values
- avoid accidentally clearing optional fields
- handle records that are missing, deleted, or inaccessible
- prevent unauthorized updates

# Phase 7: Responsive design

Ensure the redesigned UI works at widths down to 320 CSS pixels.

Expected responsive behavior:

- dashboard grids collapse from multiple columns to one
- forms collapse from multi-column layouts to one column
- action toolbars wrap cleanly
- dialogs remain usable on small screens
- navigation becomes mobile-friendly
- charts resize without clipping
- table controls remain accessible

For data tables, choose the most appropriate strategy per page:

- horizontal scrolling
- hiding nonessential columns
- expandable rows
- mobile record cards

Do not allow tables to force page-level horizontal scrolling.

# Phase 8: Loading, empty, error, and permission states

Every data-driven page must handle:

- initial loading
- background refresh
- empty dataset
- no search results
- API failure
- validation error
- authorization failure
- not-found record

Use skeletons that resemble the actual content rather than only showing a generic spinner.

Differentiate between:

- no records exist
- no records match the current filters

Provide an appropriate recovery action where possible, such as:

- Retry
- Clear filters
- Add record
- Return to list

Do not leak internal stack traces, database errors, secret values, or sensitive implementation details into the UI.

# Phase 9: Accessibility

Apply WCAG 2.2 AA-compatible practices where practical.

Ensure:

- semantic HTML
- associated form labels
- keyboard navigation
- visible focus indicators
- accessible dialog focus management
- Escape-key handling for dismissible overlays
- accessible table headers
- accessible sorting controls
- descriptive button labels
- sufficient color contrast
- appropriate ARIA attributes
- live announcements for important asynchronous results

Do not use color as the only way to communicate validation, status, or trends.

Icon-only buttons must have accessible names and tooltips where helpful.

Respect reduced-motion preferences.

# Phase 10: Next.js engineering requirements

Follow the architecture already used by the repository.

Keep React Server Components as the default where supported.

Only add "use client" to components that genuinely require:

- local interactive state
- browser APIs
- event handlers
- client-only libraries

Do not mark an entire route or layout as a client component just because a table, chart, dropdown, or form is interactive.

Keep client component boundaries small.

Avoid:

- hydration mismatches
- unnecessary useEffect calls
- duplicated server and client fetching
- unnecessary global state
- fetching protected data directly from an insecure client endpoint
- exposing server-only environment variables
- serializing sensitive data into client components

If the application uses the App Router, use relevant Next.js conventions such as:

- loading.tsx
- error.tsx
- not-found.tsx
- route-level layouts
- server actions where already appropriate
- Suspense boundaries where useful

Preserve the current router architecture. Do not migrate between the Pages Router and App Router as part of this visual redesign unless explicitly required.

# Phase 11: Libraries and dependencies

Reuse the libraries already installed in package.json wherever appropriate.

Do not introduce competing solutions when the project already has a suitable library.

For example:

- If TanStack Table is already installed, use it for table state and behavior.
- If React Hook Form is already installed, use it for forms.
- If Zod is already installed, use it for compatible validation.
- If Recharts, ApexCharts, or Chart.js is already installed, reuse it.
- If shadcn/ui, Radix UI, Headless UI, or another component system is already present, build consistently on it.

Before adding any new package:

1. Explain why the current stack cannot meet the requirement.
2. Check compatibility with the installed Next.js and React versions.
3. Avoid duplicating an existing capability.
4. Prefer actively maintained, accessible libraries.
5. Keep the dependency footprint small.

Do not upgrade major framework versions unless needed to complete the redesign and explicitly approved.

# Phase 12: Security and privacy

Preserve existing authentication and authorization checks.

UI visibility is not an authorization control. Sensitive actions must remain protected on the server.

Do not:

- log tokens, credentials, PII, or sensitive form data
- expose internal IDs unnecessarily
- place secrets in client-side environment variables
- trust client-side validation alone
- render unsanitized user-controlled HTML
- weaken CSRF, session, or access-control protections

For file uploads, preserve or implement appropriate validation for:

- allowed content types
- permitted extensions
- file-size limits
- server-side verification
- authenticated access

# Testing requirements

Add or update tests for shared components and critical workflows.

Cover important scenarios such as:

- dashboard loading and empty states
- rendering real metrics
- table search
- sorting
- filtering
- pagination
- row actions
- permission-based actions
- form defaults
- client validation
- server validation errors
- successful submission
- failed submission
- duplicate-submission prevention
- destructive-action confirmation
- responsive navigation behavior

Use the testing tools already configured in the project.

Do not replace the current test stack unnecessarily.

# Verification requirements

After implementation, run the repository's available checks, including where configured:

- TypeScript type checking
- ESLint
- unit tests
- integration tests
- production build

Fix errors introduced by the redesign.

Do not suppress legitimate TypeScript or ESLint errors using:

- any
- @ts-ignore
- disabled lint rules
- unsafe type assertions

If a pre-existing error is unrelated to the redesign, identify it separately instead of hiding it.

# Acceptance criteria

The redesign is complete only when:

- the main shell is polished and responsive
- dashboards have clear information hierarchy
- important tables no longer look like raw HTML tables
- list pages have functional toolbars and pagination
- supported filtering, searching, and sorting genuinely work
- create and edit pages use logical form sections
- form controls look consistent throughout the application
- loading, empty, error, and no-results states are implemented
- status values use accessible badges
- destructive actions require confirmation
- validation errors appear beside the relevant fields
- duplicate form submissions are prevented
- authorized behavior remains unchanged
- mobile layouts are usable
- dark mode works if the application supports it
- repeated UI patterns use shared components
- there are no new TypeScript, lint, test, or build failures
- API contracts, routes, and business logic remain intact

# Required implementation sequence

Follow this order:

1. Audit the current repository and identify the three page categories.
2. Present a concise implementation plan.
3. Establish or improve shared design tokens and components.
4. Upgrade the application shell and navigation.
5. Upgrade dashboard pages using the Analytics pattern.
6. Upgrade list pages using the Products List pattern.
7. Upgrade create and edit pages using the Add Product pattern.
8. Add loading, empty, error, permission, and confirmation states.
9. Add or update tests.
10. Run type checking, linting, tests, and the production build.
11. Fix regressions introduced by the changes.
12. Summarize the completed work.

# Final response format

At the end, provide:

1. Audit summary
2. Implementation summary
3. Shared components created or changed
4. Pages upgraded, grouped by dashboard, list, and form
5. Dependencies added or removed, with justification
6. Tests added or updated
7. Verification commands executed and their results
8. Remaining limitations or risks
9. Recommended next steps

For each changed file, give a concise explanation of what changed.

Do not claim that a build, test, lint check, or page migration succeeded unless you actually ran or completed it.

Begin by inspecting the repository.