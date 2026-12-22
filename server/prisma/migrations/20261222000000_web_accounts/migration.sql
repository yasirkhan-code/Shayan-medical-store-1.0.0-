CREATE TABLE "WebAccount" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WebAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WebAccount_email_key" ON "WebAccount"("email");
