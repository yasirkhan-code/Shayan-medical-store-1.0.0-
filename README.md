# Shayan Medical Store

A bilingual (English / Urdu) combined public storefront and private pharmacy operations dashboard for **Shayan Medical Store, Chagharzai Main Road, Ghazi Banda, Pakistan**.

## Included in this project

- Public landing page with store identity and location.
- Private staff sign-in with role-based access (`OWNER`, `MANAGER`, `CASHIER`, `INVENTORY`).
- Dashboard with sales, collections, estimated profit, customer balances, low-stock and expiry indicators.
- POS with batch selection, stock validation, expiry guard, discounts, partial payment and customer credit ledger entry.
- Product catalogue and batch/expiry/stock management.
- Customer ledger, opening balance and payment recording.
- Sales history and expense records.
- Period profit-and-loss endpoint and report view.
- Business-operations AI assistant with deterministic, database-grounded insights. The provider adapter is intentionally not connected to an external model by default.
- Audit log records for selected sensitive operations.
- PostgreSQL schema, Docker Compose database and owner seed workflow.

## Requirements

- Node.js 20 or later
- npm 10 or later
- Docker Desktop / Docker Engine (or a PostgreSQL 16 database)

## Local setup

1. Extract the ZIP and open the `shayan-medical-store` folder in VS Code.
2. Copy `server/.env.example` to `server/.env` and set a strong unique `JWT_SECRET` (32+ characters). Set `SEED_OWNER_PASSWORD` to a unique password of at least 12 characters.
3. Copy `client/.env.example` to `client/.env`.
4. Start PostgreSQL: `docker compose up -d db`
5. Install packages from the project root: `npm install`
6. Generate Prisma Client: `npm run db:generate`
7. Create the database tables: `npm run db:migrate`
8. Create the initial owner account: `npm --workspace server run db:seed`
9. Start the client and API: `npm run dev`
10. Open `http://localhost:5173`. Staff sign-in is `owner@shayan.local` with the password you supplied through `SEED_OWNER_PASSWORD`.

The seed script never hardcodes or prints the owner password. Do not commit `.env` files.

## Roles

- **OWNER:** full access, can create staff accounts and deactivate staff accounts.
- **MANAGER:** day-to-day management, reports and selected inventory/expense functions.
- **CASHIER:** sales, customer ledger and operational read access.
- **INVENTORY:** product and batch management.

Role enforcement is applied on the API, not only hidden in the interface. Review and tune the permissions against the actual store's staffing policy before production.

## Important accounting notes

- Currency is PKR.
- A credit sale records the full sale and creates a customer ledger credit for the unpaid amount.
- Payments reduce the customer's outstanding ledger balance.
- Gross profit is calculated from recorded sale-line revenue less the batch purchase cost recorded at the time of sale.
- Net profit shown is an estimate based on recorded gross profit less recorded expenses. It is not a full statutory accounting package and currently does not include every possible adjustment (tax, shrinkage, supplier payable, returns, payroll accruals, etc.).
- Product stock is batch-based. Expired batches and insufficient quantities are blocked at POS.

## Production deployment checklist

Before using this system with real store data:

1. Deploy behind HTTPS and configure production CORS origins.
2. Use managed PostgreSQL with automated encrypted backups and test restores.
3. Store secrets in the hosting provider's secret manager; rotate JWT secrets and enforce a password policy.
4. Add owner-controlled MFA, session revocation, login lockout/monitoring and a documented staff offboarding process.
5. Review local pharmacy, privacy, tax, invoicing and record-retention requirements with qualified local professionals.
6. Test sales, refunds/returns, ledger adjustments, stock reconciliation, backups and concurrent checkout before go-live.
7. Configure invoice printer/thermal receipt integration and barcode scanner hardware for the actual devices.
8. Add supplier purchasing/payables, return workflows, export/report scheduling and full staff administration UI as the next development milestone.
9. Validate all product records, batch numbers, expiry dates and purchase costs against physical stock. Never import unverified medicine data.

## Safety boundary

This is business software, not a clinical decision-support system. The AI assistant does not diagnose, prescribe, recommend substitutions or calculate doses. Store staff must follow applicable law and qualified professional guidance for dispensing. The public site does not offer online medicine ordering.

## API overview

- `POST /api/auth/login`, `GET /api/auth/me`
- `GET|POST /api/products`, `PATCH /api/products/:id`, `POST /api/products/:id/batches`
- `GET|POST /api/customers`, `GET /api/customers/:id/ledger`, `POST /api/customers/:id/payments`
- `GET|POST /api/sales`
- `GET|POST /api/expenses`
- `GET /api/dashboard`, `GET /api/reports/profit-loss`
- `POST /api/ai/ask`
- `GET|POST /api/users`, `PATCH /api/users/:id/status`
- `GET /api/public/store`, `GET /api/health`

All `/api` endpoints except login, health and public store information require a valid staff session.


## Ledger and storefront update
- Customer records support optional phone and due date, multiple named priced items, automatic creation time, overdue/received status, and removal (customers with linked sales cannot be deleted).
- Expenses support date entry and removal; owner profile name/email can be edited from the sidebar.
- Public website has a premium visual treatment and can be opened from Public Storefront in the owner dashboard. Online ordering remains disabled.
- Back up the database before changing its schema. For a development database, run npm run db:migrate in server and npm run db:generate in server. Existing opening-balance ledger entries are excluded from balance calculation to avoid double counting.
- Build and runtime verification are still required.
