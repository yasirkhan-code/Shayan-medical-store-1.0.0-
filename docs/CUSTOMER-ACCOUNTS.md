# Customer accounts and theme
Public customer accounts are separate from staff users and credit ledgers. Signup does not grant staff access. Passwords are bcrypt hashed; customer tokens are stored in sessionStorage and scoped to web-account endpoints. No email verification, password recovery, checkout or order history is implemented. Add these before production. Use HTTPS and a strong JWT_SECRET in production; configure CLIENT_ORIGIN and VITE_API_URL for your deployment.

Back up the database before applying the new additive migration. From server: npm install; npx prisma generate; npx prisma migrate deploy; npm run dev. From client: npm install; npm run dev. Do not reset the database. Existing staff accounts are unchanged. Theme preference is stored locally.
