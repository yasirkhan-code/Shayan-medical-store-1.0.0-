# Review update

Based on the supplied storefront upgrade. No database migration added by this review.

- Sales use decimal arithmetic, reject duplicate batches and invalid discounts, and conditionally decrement stock in the transaction to prevent overselling. Sale audit is recorded in the same transaction.
- Owner catalogue now offers product creation using the existing inventory API, then listing photo and description editing. Publishing remains owner-only and limited by owner confirmation to non-medicinal supplies.
- Photo selection handles asynchronous reads; server checks size and file signatures (not full image decoding).
- Async Express 4 route errors are forwarded to the error handler. API connection failures have a clearer message. POS prevents repeated clicks while saving.
- Customer and sales endpoints now restrict access to owner, manager and cashier; catalogue navigation is owner-only.

## Validation and deployment
TypeScript syntax transpilation was checked. Dependencies could not be installed in the review environment, so full type checking, builds, database migrations and end-to-end tests have NOT been verified. Run `npm install`, `npm run db:generate`, and `npm run build` locally. Back up your database before applying any pending migrations. Do not reset or delete volumes. This archive contains only the supplied migration history, which may be incomplete for a fresh database; compare with your existing database before deploying. Never run `migrate dev` against production. Preserve your own `.env` files and do not upload secrets. If login shows Failed to fetch, check API health at http://localhost:4000/api/health, VITE_API_URL in client/.env, and CLIENT_ORIGIN in server/.env against the actual frontend origin. Restart dev servers after env changes. A successful health response does not verify database connectivity.
