# Development roadmap

## Phase 1 — Core foundation (included)
Public storefront, bilingual shell, staff authentication and roles, product batches, POS checkout, customer credit ledger, expenses, dashboard metrics, basic P&L, operations-only AI insights, PostgreSQL schema and setup documentation.

## Phase 2 — Store operations completion
Supplier directory, purchase orders and goods-received notes, supplier balances, returns and void/refund workflow, stock adjustment approval, barcode scanner UX, printable receipts, customer statements, staff administration screen, audit log viewer and CSV/PDF exports.

## Phase 3 — Production hardening
Automated test suite, API integration tests, database migration review, MFA, session revocation, rate limiting for all sensitive operations, encrypted backups, restore drills, observability, deployment pipeline, accessibility and device testing.

## Phase 4 — Optional AI integrations
Connect an owner-configured AI provider behind a server-side adapter, add structured tool permissions, redact personal data from prompts, log agent actions, require human approval for writes, and evaluate answers against store-specific test cases. AI must remain outside clinical decision-making.
