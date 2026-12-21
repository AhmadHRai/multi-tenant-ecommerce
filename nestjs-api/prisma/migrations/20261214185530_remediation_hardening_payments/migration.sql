-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cod', 'mock', 'external');

-- CreateEnum
CREATE TYPE "PaymentIntentStatus" AS ENUM ('requires_payment', 'processing', 'succeeded', 'failed', 'cancelled', 'expired', 'refunded');

-- AlterTable
ALTER TABLE "CheckoutSession" ADD COLUMN     "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'cod';

-- AlterTable
ALTER TABLE "IdempotencyKey" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'cod';

-- AlterTable
ALTER TABLE "OutboxEvent" ADD COLUMN     "leaseExpiresAt" TIMESTAMP(3),
ADD COLUMN     "lockedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PaymentIntent" (
    "id" TEXT NOT NULL,
    "checkoutSessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentIntentStatus" NOT NULL DEFAULT 'requires_payment',
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "externalRef" TEXT,
    "clientSecret" TEXT,
    "failureReason" TEXT,
    "expiresAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentIntent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentIntent_externalRef_key" ON "PaymentIntent"("externalRef");

-- CreateIndex
CREATE INDEX "PaymentIntent_checkoutSessionId_idx" ON "PaymentIntent"("checkoutSessionId");

-- CreateIndex
CREATE INDEX "PaymentIntent_status_expiresAt_idx" ON "PaymentIntent"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "PaymentIntent_userId_createdAt_idx" ON "PaymentIntent"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "OutboxEvent_status_leaseExpiresAt_idx" ON "OutboxEvent"("status", "leaseExpiresAt");

-- AddForeignKey
ALTER TABLE "PaymentIntent" ADD CONSTRAINT "PaymentIntent_checkoutSessionId_fkey" FOREIGN KEY ("checkoutSessionId") REFERENCES "CheckoutSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Normalize existing emails to lowercase before enforcing case-insensitive uniqueness
UPDATE "User" SET "email" = LOWER(TRIM("email")) WHERE "email" <> LOWER(TRIM("email"));
CREATE UNIQUE INDEX "User_email_lower_unique_idx" ON "User" (LOWER("email"));

-- Ensure at most one default warehouse per vendor before adding partial unique index
WITH ranked_defaults AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "vendorId" ORDER BY "createdAt" ASC) AS rn
  FROM "Warehouse"
  WHERE "isDefault" = true
)
UPDATE "Warehouse" SET "isDefault" = false
WHERE "id" IN (SELECT "id" FROM ranked_defaults WHERE rn > 1);

CREATE UNIQUE INDEX "Warehouse_vendor_default_unique_idx" ON "Warehouse" ("vendorId") WHERE "isDefault" = true;
