import type { LenderRules } from '@bp/shared';

import type { Lender } from '../generated/prisma/client.js';

/**
 * Database row → the plain object the calculator uses.
 * Prisma returns Decimal objects for exact storage; the calculator works in numbers.
 * Keeping this in one function means the calculator never depends on Prisma.
 */
export function toLenderRules(row: Lender): LenderRules {
  return {
    id: row.id,
    name: row.name,
    interestRatePct: row.interestRatePct.toNumber(),
    assessmentBufferPct: row.assessmentBufferPct.toNumber(),
    rentalIncomeSharePct: row.rentalIncomeSharePct.toNumber(),
    creditCardCommitmentPct: row.creditCardCommitmentPct.toNumber(),
    minLivingExpensesSingle: row.minLivingExpensesSingle.toNumber(),
    minLivingExpensesCouple: row.minLivingExpensesCouple.toNumber(),
    minLivingExpensesPerDependant: row.minLivingExpensesPerDependant.toNumber(),
    maxDebtToIncome: row.maxDebtToIncome.toNumber(),
  };
}
