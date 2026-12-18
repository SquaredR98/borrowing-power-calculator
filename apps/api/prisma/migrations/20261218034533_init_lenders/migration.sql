-- CreateTable
CREATE TABLE "Lender" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "interestRatePct" DECIMAL(5,2) NOT NULL,
    "assessmentBufferPct" DECIMAL(5,2) NOT NULL,
    "rentalIncomeSharePct" DECIMAL(5,2) NOT NULL,
    "creditCardCommitmentPct" DECIMAL(5,2) NOT NULL,
    "minLivingExpensesSingle" DECIMAL(12,2) NOT NULL,
    "minLivingExpensesCouple" DECIMAL(12,2) NOT NULL,
    "minLivingExpensesPerDependant" DECIMAL(12,2) NOT NULL,
    "maxDebtToIncome" DECIMAL(5,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lender_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lender_name_key" ON "Lender"("name");
