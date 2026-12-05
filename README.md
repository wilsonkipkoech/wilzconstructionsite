# Wilz Build — construction planning and cost dashboard

A mobile-friendly, single-project-at-a-time dashboard for homeowners and site supervisors. The application stores project records in MySQL; it does not use browser storage for financial data.

## Technology

- Node.js 24.15.0, Next.js 16.5.0, React 19.3.1
- MySQL 8.4, Prisma ORM 6.19.0
- Auth.js credentials provider via `next-auth` 4.24.15
- Tailwind CSS 4.3.5, Zod 4.6.7
- Vitest 5.1.2, React Testing Library, Playwright 1.65.2

The selected packages use compatible runtime ranges: Next.js 16 requires Node.js 20.9 or newer; Node 24.15 satisfies this. Prisma 6.19 supports MySQL 8.x and Node 24. Tailwind 4 uses its PostCSS plugin. Prisma 8 was a release candidate at setup time, so this project stays on stable Prisma 6.19. `components.json` is configured for shadcn/ui; current screens use small accessible local Tailwind components to keep the runnable baseline lightweight.

## Features

- Credentials sign-in and account creation. Each project is owned by a user; project-scoped reads and mutations verify the session owner.
- Budget dashboard with phase spend, incurred costs, payments, outstanding balances, and recent transactions.
- Construction phases and progress history; suppliers and calculated supplier totals.
- Material and expense registers with server-side search, filters, sorting and pagination; add/edit on separate pages with grouped form sections and inline validation; delete via a confirmation dialog; pop-up notifications. Payments are recorded on the Payments page.
- UI: light/dark theme (design tokens in `src/app/globals.css`), shared components in `src/components/ui/`, and the authenticated shell in the `src/app/(app)` route group (URLs unchanged).
- Payment tracker with distinct cost/payment records, server-side overpayment checks, serializable database transactions, and idempotency keys.
- Project CSV exports with UTF-8 BOM, ISO dates, CSV escaping, and formula-injection protection.
- Versioned JSON backup and validated restore (10 MB limit), demo-data removal, and `/api/health`.
- Docker Compose MySQL and multi-stage Next.js image.

## Local setup

Prerequisites: Node.js 24, npm, and MySQL 8.4 (or Docker Desktop).

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to a development database, plus a random `NEXTAUTH_SECRET`.
2. Install and initialize:

   ```powershell
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   npm run dev
   ```

3. Open `http://localhost:3000`. Development seed login:
   - Email: `demo@wilz.local`
   - Password: `ChangeMe123!`

The seed is disabled when `NODE_ENV=production`. Change/remove the sample credentials before sharing a development environment. The demo costs are examples only, not current Kenyan market prices.

## Docker setup

```powershell
Copy-Item .env.example .env
# Set NEXTAUTH_SECRET in .env to a unique random value.
docker compose up --build
```

The app is at `http://localhost:3000`. The Compose MySQL password is development-only; never use it in production. The `mysql_data` volume persists the database. Production credentials and `NEXTAUTH_SECRET` must come from a deployment secrets manager. A one-shot Compose migration service applies checked-in migrations before starting the server.

## Database and accounting decisions

- MySQL `DECIMAL(19,2)` stores money; material quantities use `DECIMAL(19,4)`. Multiplication is performed with Prisma Decimal and rounded to two decimal places. Currency formatting does not convert large money values through binary floating point.
- `MaterialPayment` and `ExpensePayment` are separate tables. A payment must reference exactly one existing payable through a real foreign key. Payments are never added to expenditure; project spend is derived only from delivery totals and expense amounts.
- The cost and its audit event are inserted atomically (no initial payment is captured with a cost). Additional payments use a serializable Prisma transaction, re-read the payable and its existing payments, reject overpayment, and enforce a unique idempotency key.
- Materials and expenses can be edited and deleted. Edits use the `version` column for optimistic concurrency and are rejected if they would reduce the cost below the amount already paid. Deleting a cost also deletes its linked payments (the user is warned first). Every change writes an audit event.
- Phase/supplier records use archival fields and restrictive history relations; supplier totals are derived from linked deliveries and payments.
- Dates are stored as date-only values. Forms use the user's local current date; display/export uses ISO `YYYY-MM-DD`. Demo project timezone is `Africa/Nairobi`.
- A phase is considered attention-worthy when it uses at least 90% of its budget while progress is below 80%.

## Commands

```powershell
npm run dev
npm run build
npm start
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run db:generate
npm run db:migrate
npm run db:deploy
npm run db:seed
```

Before the first Playwright run, install its browser with `npx playwright install chromium`. Playwright tests need a migrated and seeded development database. The test scripts currently include domain unit coverage and a sign-in E2E smoke test; provision a dedicated MySQL test database before adding database-mutating integration tests.

## Backup, privacy, and recovery

Backup files include project settings, phases, suppliers, material deliveries, expenses, payments, and progress history, but exclude passwords, sessions, and secrets. Restore validates schema version, fields, basic relationships, decimal formats, and size before replacing project records transactionally. Keep backup files private: they contain financial and potentially supplier data. Restoring is destructive for the selected project; download a current backup first.

The app stores basic account, construction project, financial, and optional supplier-contact information in the configured MySQL database. For database recovery, schedule encrypted MySQL backups at the infrastructure layer and periodically test restore to a separate database. A JSON project backup supplements, but does not replace, operational database backups.

## Deployment and known limitations

Set `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, and `APP_URL` securely. Require HTTPS in production and configure MySQL with least-privilege credentials. Add a shared rate limiter at the edge for sign-in and restore if publicly exposed. The simple credentials provider is suitable for a private/self-hosted project; production account recovery and email verification are not implemented.

This runnable baseline currently opens the first owned project for a signed-in user and focuses on daily cost entry, payment tracking, dashboard, reports, and backups. Phase creation, detail editing, progress tracking, and safe archival are included; supplier archival is included. Historical transaction editing/reversal, phase reordering, category management, full filter/sort/pagination, chart widgets, and integration tests against MySQL remain follow-on features. No inactive controls are presented for those unsupported operations.

If a migration fails, preserve the database and inspect the Prisma migration status before retrying. Do not delete the MySQL volume to fix production migration problems. Use a copy of the database for recovery testing.
