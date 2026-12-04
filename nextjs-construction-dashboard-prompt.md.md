# Full-Stack Next.js Construction Planning & Cost Dashboard

> Production implementation prompt for Microsoft Copilot

## Technology Direction

- Next.js App Router
- TypeScript
- MySQL 8.x
- Prisma ORM
- Auth.js
- Tailwind CSS
- shadcn/ui
- React Hook Form
- Zod
- Vitest
- React Testing Library
- Playwright
- Docker / Docker Compose

---

# Implementation Prompt


Build a Full-Stack Next.js Construction Planning and Cost Dashboard
Role
Act as a senior full-stack engineer, software architect, database designer, QA engineer, and UX designer.
Build a complete, production-quality Construction Planning, Budget, Payment, and Cost Tracking Dashboard for an individual homeowner constructing a three-bedroom residential house.
This is not an apartment, commercial building, or enterprise construction-management platform. It must remain practical and simple enough for a homeowner or site supervisor to use daily, especially from a mobile phone at a construction site.
1. Goal
Convert the supplied construction dashboard specification into a production-grade, full-stack application using:
Next.js App Router
TypeScript
MySQL
Prisma ORM
Tailwind CSS
shadcn/ui
Zod validation
Server Actions and Route Handlers
Vitest
React Testing Library
Playwright
Docker and Docker Compose
The application must persist data in MySQL rather than browser localStorage.
Preserve the original application’s workflows, calculations, accounting rules, validation requirements, reporting requirements, exports, mobile-first behavior, and usability principles.
The core product principle is:
Record once, calculate everywhere.
When a transaction is recorded, all related dashboards, balances, phase expenditure, supplier totals, reports, and outstanding amounts must derive from that single source of truth.
2. Source of Truth
Use the attached Three-Bedroom House Construction Planning & Cost Dashboard specification as the primary functional source of truth.
You may:
Improve the UX.
Normalize and strengthen the data model.
Improve security, accessibility, maintainability, and performance.
Replace unsuitable single-file implementation patterns with proper full-stack architecture.
Introduce supporting technical mechanisms required for production reliability.
You must not:
Remove core functionality without explaining why.
Change the defined financial calculations.
Double-count payments as project expenditure.
Require users to enter calculated totals manually.
Replace the simple homeowner-oriented experience with an enterprise construction platform.
add decorative controls that do not work.
leave TODO items or non-functional placeholders.
If a requirement is ambiguous, make a reasonable production-grade decision, document it, and preserve the original business intent.
3. Technical Stack
Use the following stack unless a dependency is technically incompatible:
Application
Next.js using the latest stable App Router
React
TypeScript with strict mode enabled
Node.js LTS
Tailwind CSS
shadcn/ui
Lucide React icons
Forms and validation
React Hook Form
Zod
@hookform/resolvers
Shared validation schemas where practical
Validation must run on both client and server. Client-side validation is for usability; server-side validation is authoritative.
Database
MySQL 8.4 LTS or a compatible MySQL 8.x version
Prisma ORM
Prisma Migrate
Proper foreign keys, indexes, unique constraints, decimal columns, and transaction boundaries
Do not use JavaScript floating-point arithmetic as the authoritative mechanism for money.
Use Prisma Decimal and suitable MySQL DECIMAL columns, such as:
Plain Text
DECIMAL(19,2)
Use suitable decimal precision for material quantities, such as:
Plain Text
DECIMAL(19,4)
Testing
Vitest for unit tests
React Testing Library for component tests
Playwright for end-to-end tests
A dedicated MySQL test database for integration testing
Deployment and operations
Docker
Docker Compose
Multi-stage production Dockerfile
Health-check endpoint
Environment-variable configuration
.env.example
Structured application logging
Database migrations
Seed script
Production build verification
README with local and Docker setup instructions
4. Architecture
Use a modular, layered structure similar to:
Plain Text
src/
app/
(dashboard)/
dashboard/
phases/
materials/
expenses/
suppliers/
payments/
reports/
settings/
api/
health/
exports/
backups/
components/
ui/
dashboard/
forms/
tables/
charts/
layout/
features/
projects/
phases/
materials/
expenses/
suppliers/
payments/
reports/
backups/
server/
actions/
queries/
services/
repositories/
db/
lib/
auth/
validation/
money/
dates/
csv/
backup/
errors/
logging/
types/
prisma/
schema.prisma
migrations/
seed.ts
tests/
unit/
integration/
e2e/
Apply:
Clear separation between UI, application services, business logic, and persistence.
Dependency direction that keeps financial calculations testable without UI or database dependencies.
Server Components for read-heavy pages where appropriate.
Client Components only where interaction requires them.
Server Actions for trusted form mutations where appropriate.
Route Handlers for file exports, health checks, and integration-style endpoints.
revalidatePath or revalidateTag after successful mutations.
Database transactions for multi-record financial operations.
Avoid:
Fat page components.
Business logic inside React components.
Direct database calls from Client Components.
Duplicated calculation logic.
Returning raw database errors to users.
Using client-calculated totals as trusted values.
Transferring unnecessary server data to the browser.
5. Authentication and Project Ownership
Implement authentication using Auth.js with a credentials-based provider for local development.
Structure the data model so that:
A user can own one or more construction projects.
Project data is isolated by project ownership.
Every project-scoped query and mutation verifies authorization on the server.
Users cannot access another user’s project by modifying a URL or request.
Passwords are securely hashed using Argon2id or bcrypt with an appropriate work factor.
Session cookies are secure, HTTP-only, and use an appropriate SameSite policy in production.
Seed one clearly documented development user. Do not use the development credentials in production.
Keep the authorization model simple, but design it so roles such as OWNER, SUPERVISOR, and VIEWER can be added later without restructuring the financial domain.
6. Core Domain Model
Design and implement at least the following entities.
User
Include:
ID
Name
Email
Password hash
Created timestamp
Updated timestamp
Project
Include:
ID
Owner/user relationship
Project name
Owner name, optional
Location, optional
Currency, default KES
Total budget
Configurable high-value transaction threshold
Current phase, optional
Demo-data indicator
Created timestamp
Updated timestamp
ConstructionPhase
Include:
ID
Project ID
Name
Display order
Budget, optional
Start date, optional
Expected completion date, optional
Actual completion date, optional
Progress percentage
Status
Notes
Soft-delete or safe archival mechanism where appropriate
Created timestamp
Updated timestamp
Supported statuses:
NOT_STARTED
IN_PROGRESS
COMPLETED
ON_HOLD
Supplier
Include:
ID
Project ID
Supplier/business name
Contact person, optional
Phone number, optional
Notes, optional
Active/archive status
Created timestamp
Updated timestamp
Supplier financial totals must be calculated from transactions and payments. Do not persist manually editable supplier totals.
MaterialDelivery
Include:
ID
Project ID
Phase ID
Supplier ID, optional
Delivery date
Material name
Quantity
Unit
Unit cost
Notes, optional
Version or equivalent optimistic concurrency mechanism
Created timestamp
Updated timestamp
Created-by user where useful
Calculate the authoritative total on the server:
Plain Text
Material Total = Quantity × Unit Cost
Do not trust a total supplied by the browser.
Expense
Include:
ID
Project ID
Phase ID, optional where the business rules allow it
Expense date
Description
Category
Amount
Payee, optional
Supplier ID, optional
Notes, optional
Version or equivalent optimistic concurrency mechanism
Created timestamp
Updated timestamp
Suggested categories:
Labour
Transport
Equipment Hire
Professional Fees
Approvals / Permits
Water
Electricity
Security
Food / Refreshments
Waste Disposal
Other
Allow project-specific expense categories.
Payment
Payments must be separate cash movements against an existing incurred cost.
Include:
ID
Project ID
Payment date
Amount
Payment reference, optional
Notes, optional
Created timestamp
Updated timestamp
Created-by user where useful
Model a safe relationship between a payment and a payable material delivery or expense. Prefer a design that enforces exactly one payable target and prevents orphan payments.
If Prisma polymorphic relations would weaken referential integrity, use one of these approaches:
Separate MaterialPayment and ExpensePayment tables; or
A shared payable/transaction abstraction with strong foreign keys.
Choose the clearest option and explain the trade-off in the README.
ProgressUpdate
Include:
ID
Project ID
Phase ID
Progress percentage
Status
Note, optional
Updated-by user
Created timestamp
Keep progress history instead of overwriting all evidence of previous updates.
AuditEvent
Record important events such as:
Material delivery created, updated, or deleted
Expense created, updated, or deleted
Payment recorded or reversed
Phase progress updated
Project settings changed
Backup restored
Demo data removed
Project data reset
Do not store secrets, passwords, session values, or unnecessary personal data in audit records.
7. Default Construction Phases
Seed the following phases in order:
Planning / Approvals
Site Preparation
Excavation
Foundation
Ground Floor / Slab
Walling
Ring Beam / Structural Works
Roofing
Plumbing
Electrical
Doors & Windows
Plastering
Flooring / Tiling
Ceiling
Painting
Kitchen & Bathroom Fittings
External Works / Drainage
Final Finishing
Allow users to:
Add phases.
Rename phases.
Edit phase details.
Reorder phases.
Archive or safely delete phases.
Select the active phase.
Update progress without opening the full phase editor.
Prevent destructive deletion when a phase is referenced by transactions. Offer archiving or reassignment instead.
8. Financial Integrity Rules
Implement all financial calculations in a centralized, testable domain service.
Material total
Plain Text
Material Total = Quantity × Unit Cost
Phase spend
Plain Text
Phase Spend =
Material totals assigned to the phase
+ Expense amounts assigned to the phase
Total material spend
Plain Text
Total Material Spend = Sum of material delivery totals
Total miscellaneous spend
Plain Text
Total Miscellaneous Spend = Sum of expense amounts
Total project spend
Plain Text
Total Project Spend =
Total Material Spend
+ Total Miscellaneous Spend
Remaining project budget
Plain Text
Remaining Project Budget =
Project Budget
- Total Project Spend
Phase variance
Plain Text
Phase Variance =
Phase Budget
- Phase Spend
Transaction outstanding amount
Plain Text
Outstanding =
Transaction Cost
- Valid Payments Made
Budget-used percentage
Plain Text
Budget Used % =
Total Project Spend ÷ Total Project Budget × 100
When the project budget is zero or absent, return an explicit “Budget not set” state rather than NaN, Infinity, or a misleading percentage.
Critical accounting rule
Payments must never be added to project expenditure.
Example:
Material purchased: KES 100,000
First payment: KES 50,000
Second payment: KES 50,000
Total project expenditure: KES 100,000
Total paid: KES 100,000
Outstanding: KES 0
The project expenditure must never become KES 200,000.
Money and rounding
Store money in DECIMAL, not floating-point columns.
Perform calculations using Prisma Decimal or a safe decimal library.
Define and document rounding behavior.
Round currency presentation to the currency’s configured minor units.
Do not use formatted strings as input to calculations.
Never display NaN, Infinity, undefined, or negative zero.
Payment concurrency
Prevent two concurrent payment requests from overpaying the same transaction.
When recording a payment:
Start a database transaction.
Lock or safely re-read the target payable.
Calculate the current outstanding amount.
Reject payments above the outstanding amount.
Insert the payment.
Commit atomically.
Also make payment submission idempotent by accepting an idempotency key and enforcing a suitable unique constraint.
9. Dashboard
Create a responsive dashboard that answers the following immediately:
What is the project budget?
How much has been spent?
How much remains?
How much has been paid?
How much is outstanding?
What phase is currently active?
How much has each phase consumed?
Which phases are approaching or exceeding budget?
How far has the project progressed?
Display cards for:
Total project budget
Total spent
Remaining budget
Budget used percentage
Total material cost
Total miscellaneous cost
Total paid
Outstanding amount
Current construction phase
Overall project progress
Use explicit status labels in addition to colour:
Healthy
Approaching budget
Over budget
Attention required
Suggested thresholds:
Healthy: below 80% of allocated budget
Warning: 80% to 99.99%
Over budget: 100% or above
For individual phases, also warn when phase expenditure reaches at least 90% of the phase budget while progress is materially below completion. Document the chosen progress-gap rule.
Include:
Budget progress visualization
Current-phase summary
Spending by phase
Paid versus outstanding
Recent transactions
Quick actions
Clear empty states
Demo-data notice
10. Fast Data-Entry Workflows
Provide a prominent + Add control that offers:
Add Material Delivery
Add Expense
Record Payment
Update Phase Progress
Add Supplier
Optimize common transactions to be recordable in approximately 30 seconds.
Forms must:
Default dates to today.
Default the phase to the active phase.
Suggest existing suppliers.
Suggest previously entered material names.
Suggest the previously used unit for a selected material.
Never automatically reuse a previous unit price.
Optionally show the previous unit price as informational text.
Preserve valid values when validation fails.
Prevent repeated submission.
Show a loading state during submission.
Show a clear success confirmation.
Refresh affected dashboard data without a full browser reload.
11. Material Delivery Workflow
Capture:
Date
Material
Construction phase
Quantity
Unit
Unit cost
Supplier
Initial payment status
Initial amount paid where relevant
Optional notes
Provide units including:
Bags
Tonnes
Kilograms
Pieces
Metres
Litres
Loads
Rolls
Boxes
Square metres
Custom unit
Calculate and prominently display the material total before submission, but recalculate it authoritatively on the server.
Payment choices:
Fully Paid
Partially Paid
Not Paid
Behavior:
Fully Paid creates a payment equal to the material total.
Partially Paid requires an amount greater than zero and lower than the total.
Not Paid creates no payment.
The material delivery and initial payment must be saved in one database transaction.
A failure must not leave a delivery without its intended initial payment or vice versa.
Support:
View
Edit
Delete or reverse safely
Duplicate
Duplicating must prefill only safe reusable fields:
Material
Phase
Supplier
Unit
Require the user to confirm:
Date
Quantity
Current unit price
Supplier
Payment information
Never automatically save a duplicated delivery.
12. Expenses
Provide a short, mobile-friendly expense form.
Capture:
Date
Description
Category
Phase
Amount
Payee
Payment status
Amount paid where applicable
Notes
Place uncommon fields under a “More details” section.
Support:
View
Edit
Delete or reverse safely
Search
Filter
Additional payments
If historical financial records are changed after payments exist, prevent invalid states. Either:
Block changing the transaction amount below the amount already paid; or
Require reversing or adjusting the associated payments first.
Document and test the chosen behavior.
13. Payment Tracker
Differentiate between:
Cost incurred or committed
Cash paid
Outstanding balance
Display:
Total incurred
Total paid
Total outstanding
Fully paid transactions
Partially paid transactions
Unpaid transactions
Allow additional payments against outstanding material deliveries and expenses.
Provide a transaction ledger showing:
Payable type
Description
Original amount
Payments made
Outstanding amount
Payment status
Payment history
Use these derived payment statuses:
UNPAID
PARTIALLY_PAID
PAID
Do not rely on a separately editable payment-status column if it can be derived from cost and payment totals.
14. Supplier Management
Capture:
Supplier/business name
Contact person
Phone number
Notes
Derive:
Materials supplied
Number of transactions
Total purchases
Total paid
Outstanding balance
Allow creating a supplier while entering a material delivery without losing the unfinished delivery form.
Archive suppliers rather than breaking historical records. Historical transactions must continue displaying the original supplier.
15. Search, Filters, Pagination, and Sorting
Support server-side search, sorting, filtering, and pagination for transaction registers.
Relevant filters include:
Construction phase
Date range
Material
Supplier
Expense category
Payment status
Payable type
Free-text search
Keep filters usable on a 320-pixel-wide mobile display.
Persist useful filters in URL search parameters so filtered views can be bookmarked and shared within an authenticated session.
Add database indexes based on actual query patterns, including suitable indexes for:
Project and date
Project and phase
Project and supplier
Project and category
Payment target and payment date
Phase ordering
16. Reports and Visualizations
Include practical reports for:
Total project spending
Spending by phase
Materials expenditure
Miscellaneous expenditure
Labour expenditure
Supplier expenditure
Paid versus outstanding
Budget versus actual
Overall project progress
Phase budget variance
Use a small number of accessible visualizations, such as:
Budget versus amount spent
Spending by phase
Materials versus miscellaneous costs
Paid versus outstanding
Construction progress
Use a library such as Recharts, but ensure each chart has an accessible text or tabular alternative.
Do not turn this into an enterprise analytics platform.
17. CSV Export
Provide authenticated, project-scoped CSV exports for:
Materials
Miscellaneous expenses
All incurred costs
Payments
Phase budget variance
Requirements:
UTF-8 output.
Clear column headings.
Correct CSV escaping.
Dates in an unambiguous ISO-compatible format.
Currency values exported as numeric values rather than formatted display strings.
Formula-injection protection for values beginning with =, +, -, or @.
Authorization checks before export.
No cross-project data exposure.
18. Backup and Restore
Provide a dedicated Backup & Settings area.
Export backup
Export versioned JSON containing:
Backup schema version
Export timestamp
Project settings
Phases
Materials
Expenses
Suppliers
Payments
Progress history
Project-specific categories
Relevant application settings
Do not export:
Password hashes
Sessions
Authentication secrets
Environment variables
Data belonging to other projects or users
Import backup
Before import:
Parse JSON safely.
Verify the backup schema version.
Validate it using Zod.
Validate IDs, relationships, decimals, dates, and enums.
Reject malformed, oversized, or unsupported backups.
Show a summary of what will be imported.
Warn that existing project data may be replaced.
Require explicit confirmation.
Restore using a database transaction.
Roll back the complete import if any step fails.
Recalculate all derived totals from source transactions and payments.
Never trust exported calculated totals.
Set and document a reasonable upload limit, such as 10 MB, and reject larger imports unless explicitly configured otherwise.
19. High-Value Confirmation
Use the configurable project threshold to detect high-value materials and expenses.
If a transaction reaches or exceeds the threshold, show a confirmation review containing:
Transaction type
Description or material
Quantity and unit where applicable
Unit cost where applicable
Total amount
Phase
Supplier or payee
Initial payment amount
Outstanding amount
Provide:
Go Back
Confirm and Save
The server must still validate the transaction after confirmation.
20. Unsaved Changes Protection
Warn users before dismissing a changed form.
Only show the warning when values differ from the original form state.
Provide:
Continue Editing
Discard Changes
Cover:
Browser/tab navigation where technically reliable.
In-application navigation.
Modal or drawer closure.
Cancel actions.
Do not show unnecessary warnings when the form has not changed.
21. Validation
Validate all mutations on the server.
Prevent:
Missing required information
Empty names
Zero or negative quantities
Negative unit prices
Zero or negative expenses
Invalid dates
Invalid decimal formats
Progress below 0
Progress above 100
Invalid phase statuses
Payments above outstanding balances
Duplicate submissions
Cross-project foreign-key references
Unauthorized access
Unsafe backup imports
Use concise field-level validation messages.
Examples:
“Quantity must be greater than zero.”
“Amount paid cannot exceed the outstanding balance.”
“Select a phase belonging to this project.”
“Progress must be between 0% and 100%.”
Use consistent error responses for Route Handlers, including:
Error code
User-safe message
Field errors where applicable
Correlation ID
Do not expose stack traces, SQL, database credentials, or internal infrastructure details.
22. Security and Privacy
Apply:
OWASP Top 10 controls
OWASP API Security Top 10 controls
Secure server-side authorization
Input validation
Output encoding
CSRF protection appropriate to the selected authentication and mutation patterns
Secure cookie settings
Rate limiting for authentication and sensitive import/export operations
Security headers
Least-privilege database credentials
Secret management through environment variables
Dependency auditing
Never:
Hardcode secrets.
Log passwords, session tokens, backup contents, or unnecessary personal data.
Trust project IDs supplied by the client without ownership verification.
Trust calculated financial fields supplied by the client.
Render untrusted HTML.
Return raw Prisma errors to users.
Keep collected personal information minimal. The application only needs basic account, project, supplier, and optional project-owner details.
Include a short privacy note explaining:
What information is stored.
Why it is stored.
That project data is kept in the configured MySQL database.
That exports may contain financial and supplier information.
That users should protect exported backup files.
23. Accessibility and Responsive Design
Apply WCAG 2.2 AA-oriented practices:
Semantic page structure
Visible labels
Keyboard access
Visible focus states
Sufficient contrast
Descriptive button text
Accessible dialogs
Accessible error summaries
aria-live confirmation messages
Status text that does not depend on colour
Touch targets suitable for mobile use
Responsive content at approximately 320 CSS pixels
Use:
Dark charcoal navigation
White or light-grey content backgrounds
Construction orange or amber accents
Green for healthy states
Amber for warnings
Red for errors and overspending
Support light and dark themes if it does not compromise simplicity.
Use a compact sidebar on desktop and a mobile-friendly navigation pattern on smaller screens.
24. Reliability and Edge Cases
Handle:
No budget configured
Zero budget
No transactions
Decimal material quantities
Very large monetary values
Archived suppliers
Renamed or archived phases
Transactions linked to historical suppliers or phases
Expenses without suppliers
Partial payments
Multiple payments
Concurrent payment attempts
Duplicate form submissions
Stale edits
Invalid imported JSON
Unsupported backup versions
Database errors
Empty search results
Phases without budgets
Phases with expenditure but no progress updates
Time-zone differences
Failed export requests
Use project-local dates consistently. Document the date and time-zone policy.
For Kenya-based default demo data, use:
Plain Text
Africa/Nairobi
Do not assume demo prices are current market prices. Display:
Demo prices are examples only and are not current Kenyan market prices.
25. Demo Data
Create realistic but clearly labelled demonstration data using KES.
Include examples such as:
Cement
Building stones or blocks
Sand
Ballast
Reinforcement steel
Timber
Roofing materials
Plumbing materials
Electrical materials
Labour
Transport
Seed examples covering:
Fully paid material purchase
Partially paid material purchase
Unpaid expense
Multiple payments against one transaction
Several construction phases
Supplier balances
Progress updates
Provide a “Remove Demo Data & Start My Project” action.
Requirements:
Require explicit confirmation.
Remove only demo data belonging to the selected project.
Preserve the user account.
Run the operation transactionally.
Record an audit event.
26. Observability
Implement structured server logging with:
Correlation ID
Request or operation name
User ID where appropriate
Project ID where appropriate
Duration
Result
Safe error category
Do not log:
Passwords
Authentication tokens
Cookies
Database credentials
Full backup payloads
Unnecessary supplier contact information
Free-form notes unless specifically sanitized and justified
Provide:
/api/health for basic application health
A database-readiness check suitable for container orchestration
Clear production error boundaries
A custom not-found page
User-safe error messages
27. Testing Requirements
Write meaningful tests rather than only testing that components render.
Unit tests
Cover:
Material-total calculation
Project-spend calculation
Phase-spend calculation
Phase-variance calculation
Outstanding-balance calculation
Budget-used percentage with zero budget
Payment-status derivation
Decimal rounding
High-value threshold logic
CSV escaping and formula-injection protection
Backup-schema validation
Integration tests
Use a real test database to cover:
Creating a material delivery
Creating a material delivery with a full initial payment
Creating a material delivery with a partial payment
Creating an expense
Adding a subsequent payment
Rejecting overpayments
Preventing concurrent overpayment
Idempotent payment submission
Editing material and expense records
Preventing cost reduction below paid amount
Safe phase archiving
Supplier-total derivation
Authorization and project isolation
Backup restore rollback
Derived dashboard totals
Component tests
Cover:
Material form
Expense form
Payment form
Progress form
Validation messages
High-value confirmation
Unsaved-change confirmation
Empty states
Mobile navigation
Accessible interactions
Playwright end-to-end tests
Cover:
Sign in.
Create or open a project.
Set a project budget.
Add a supplier.
Add a material delivery.
Add a partially paid expense.
Record a later payment.
Verify outstanding balance.
Verify total expenditure excludes duplicate payment counting.
Update phase progress.
Filter transaction registers.
Export CSV.
Export and restore a backup.
Remove demo data.
Confirm responsive operation on a mobile viewport.
Add an explicit regression test proving:
Plain Text
KES 100,000 purchase
+ KES 50,000 payment
+ KES 50,000 payment
= KES 100,000 project expenditure
28. Database and Migration Requirements
Provide:
Complete schema.prisma
Initial migration
Useful indexes
Foreign-key behavior
Seed file
Test-database strategy
Migration commands
Rollback or recovery guidance
Avoid destructive cascade deletion of historical financial data.
Use:
Restrictive foreign keys where financial history must be preserved.
Archive flags or timestamps where deletion would destroy reporting integrity.
Transactions for compound writes.
Unique constraints for idempotency.
Optimistic concurrency or version checks for stale updates.
Explain important schema decisions in the README.
29. Docker and Configuration
Provide:
Multi-stage Dockerfile
docker-compose.yml
Next.js application service
MySQL service
Persistent MySQL volume
Health checks
Non-root application container where practical
.dockerignore
.env.example
Expected environment variables include:
Plain Text
DATABASE_URL=
AUTH_SECRET=
AUTH_URL=
APP_URL=
NODE_ENV=
Do not include real credentials.
Configure MySQL with development-only credentials in Docker Compose and clearly state that production credentials must come from a secrets manager or deployment platform.
30. README
Provide a thorough but concise README covering:
Product purpose
Architecture
Technology versions
Prerequisites
Environment configuration
Local setup
Docker setup
Prisma migration commands
Seed commands
Test commands
Production build command
Demo login
Financial calculation rules
Payment double-counting prevention
Backup and restore design
Authorization model
Security considerations
Known trade-offs
Deployment guidance
MySQL backup guidance
Troubleshooting
31. Required Deliverables
Generate the complete project implementation, including:
package.json
Next.js configuration
TypeScript configuration
Tailwind configuration
shadcn/ui setup
Prisma schema
Database migration
Seed script
Authentication
Layout and navigation
Dashboard
Phases module
Materials module
Expenses module
Suppliers module
Payments module
Reports module
Backup and settings module
Server Actions
Route Handlers
Validation schemas
Domain calculation services
Error handling
Logging
Docker configuration
.env.example
Unit tests
Integration tests
Playwright tests
README
All code must be complete and runnable. Do not use pseudocode, ellipses, omitted sections, unfinished TODOs, or non-functional placeholder buttons.
32. Implementation Sequence
Because this is a substantial application, deliver it in coherent phases while maintaining a consistent architecture.
Phase 1: Architecture and foundation
Provide:
Architecture decisions
Final project tree
Dependency list with versions
Prisma schema
Database relationships
Authentication design
Financial calculation design
Setup and configuration files
Phase 2: Core domain and server layer
Implement:
Validation schemas
Money utilities
Repositories
Domain services
Server Actions
Route Handlers
Authorization
Error handling
Audit events
Phase 3: User interface
Implement:
Application shell
Dashboard
Materials
Expenses
Payments
Phases
Suppliers
Reports
Settings
Responsive forms
Dialogs and confirmations
Charts and tables
Phase 4: Exports, backups, and demo management
Implement:
CSV exports
JSON project backup
Validated restore
Demo-data removal
Project reset controls
Phase 5: Testing and operational readiness
Implement:
Unit tests
Integration tests
End-to-end tests
Docker setup
Health checks
README
Production build checks
At the end of each phase:
List files created or changed.
Provide complete contents for every new or changed file.
State the commands needed to run or verify that phase.
Identify any assumptions.
Confirm which acceptance criteria are satisfied.
Do not regenerate unchanged files unless necessary.
If response limits prevent completing a phase, stop only at a file boundary and state the exact next file to produce. Maintain naming and architecture consistently across subsequent responses.
33. Acceptance Criteria
The implementation is complete only when:
The application starts successfully.
MySQL migrations apply successfully.
Demo data seeds successfully.
Authentication works.
Project data is isolated by user.
Materials, expenses, suppliers, phases, progress, and payments support their required workflows.
A transaction updates all relevant summaries without duplicate entry.
Payments never increase project expenditure.
Partial and subsequent payments update outstanding balances correctly.
Overpayments and concurrent overpayments are rejected.
Dashboard totals match transaction data.
Phase totals are derived from transactions.
Supplier totals are derived from transactions and payments.
Search, filters, sorting, and pagination work.
CSV exports work.
Backup export and validated restore work.
Demo-data removal works safely.
Validation is enforced on the server.
All visible buttons perform their stated action.
The interface works at approximately 320 CSS pixels without horizontal page scrolling.
Accessibility checks expose no obvious critical violations.
Unit, integration, and end-to-end tests pass.
npm run build succeeds.
Docker Compose starts the application and MySQL successfully.
No secrets or real credentials are committed.
34. Final Quality Standard
The finished application must feel like a tool that a homeowner or site supervisor can actually use every day while constructing a three-bedroom house.
Prioritize:
Fast data entry
Accurate financial calculations
Prevention of payment double-counting
Clear project expenditure
Construction-phase visibility
Budget control
Payment tracking
Mobile usability
Secure centralized persistence
Reliable backup and recovery
Practical reporting
Maintainable production-quality code
Start with Phase 1: Architecture and foundation. Before producing code, state the exact stable versions selected for Next.js, Node.js, MySQL, Prisma, Auth.js, Tailwind CSS, shadcn/ui, Zod, Vitest, and Playwright. Confirm compatibility among those versions, and then provide the complete Phase 1 implementation.