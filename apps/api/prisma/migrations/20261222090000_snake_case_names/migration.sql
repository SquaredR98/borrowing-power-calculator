-- Rename tables and columns to snake_case.
-- Hand-written: Prisma would generate DROP TABLE + CREATE TABLE here, which deletes every row.
-- RENAME keeps all data. Constraint and index names are renamed to the ones Prisma expects,
-- so `prisma migrate diff` reports no drift afterwards.

-- Tables
ALTER TABLE "Lender" RENAME TO "lenders";
ALTER TABLE "Scenario" RENAME TO "scenarios";

-- lenders: columns
ALTER TABLE "lenders" RENAME COLUMN "interestRatePct" TO "interest_rate_pct";
ALTER TABLE "lenders" RENAME COLUMN "assessmentBufferPct" TO "assessment_buffer_pct";
ALTER TABLE "lenders" RENAME COLUMN "rentalIncomeSharePct" TO "rental_income_share_pct";
ALTER TABLE "lenders" RENAME COLUMN "creditCardCommitmentPct" TO "credit_card_commitment_pct";
ALTER TABLE "lenders" RENAME COLUMN "minLivingExpensesSingle" TO "min_living_expenses_single";
ALTER TABLE "lenders" RENAME COLUMN "minLivingExpensesCouple" TO "min_living_expenses_couple";
ALTER TABLE "lenders" RENAME COLUMN "minLivingExpensesPerDependant" TO "min_living_expenses_per_dependant";
ALTER TABLE "lenders" RENAME COLUMN "maxDebtToIncome" TO "max_debt_to_income";
ALTER TABLE "lenders" RENAME COLUMN "isActive" TO "is_active";
ALTER TABLE "lenders" RENAME COLUMN "sortOrder" TO "sort_order";
ALTER TABLE "lenders" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "lenders" RENAME COLUMN "updatedAt" TO "updated_at";

-- scenarios: columns
ALTER TABLE "scenarios" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "scenarios" RENAME COLUMN "updatedAt" TO "updated_at";

-- Constraints and indexes (Prisma's default names follow the table/column names)
ALTER TABLE "lenders" RENAME CONSTRAINT "Lender_pkey" TO "lenders_pkey";
ALTER INDEX "Lender_name_key" RENAME TO "lenders_name_key";
ALTER TABLE "scenarios" RENAME CONSTRAINT "Scenario_pkey" TO "scenarios_pkey";
ALTER INDEX "Scenario_updatedAt_idx" RENAME TO "scenarios_updated_at_idx";
