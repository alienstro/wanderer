-- CreateEnum
CREATE TYPE "BillingKind" AS ENUM ('pack', 'plan');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EnergyReason" ADD VALUE 'purchase';
ALTER TYPE "EnergyReason" ADD VALUE 'plan_grant';
ALTER TYPE "EnergyReason" ADD VALUE 'plan_reset';
ALTER TYPE "EnergyReason" ADD VALUE 'reversal';

-- CreateTable
CREATE TABLE "billing_customers" (
    "user_id" UUID NOT NULL,
    "dodo_customer_id" TEXT NOT NULL,

    CONSTRAINT "billing_customers_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "billing_subscriptions" (
    "dodo_subscription_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "next_billing_at" TIMESTAMP(3) NOT NULL,
    "cancel_at_period_end" BOOLEAN NOT NULL,

    CONSTRAINT "billing_subscriptions_pkey" PRIMARY KEY ("dodo_subscription_id")
);

-- CreateTable
CREATE TABLE "billing_payments" (
    "dodo_payment_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "BillingKind" NOT NULL,
    "energy" INTEGER NOT NULL,
    "credited_energy" INTEGER NOT NULL,
    "paid_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_payments_pkey" PRIMARY KEY ("dodo_payment_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "billing_customers_dodo_customer_id_key" ON "billing_customers"("dodo_customer_id");

-- CreateIndex
CREATE INDEX "billing_subscriptions_user_id_idx" ON "billing_subscriptions"("user_id");

-- CreateIndex
CREATE INDEX "billing_payments_user_id_paid_at_idx" ON "billing_payments"("user_id", "paid_at");

-- AddForeignKey
ALTER TABLE "billing_customers" ADD CONSTRAINT "billing_customers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_subscriptions" ADD CONSTRAINT "billing_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
