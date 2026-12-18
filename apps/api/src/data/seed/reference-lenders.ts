import type { LenderRules } from '@bp/shared';

/**
 * The three lenders from the brief (section 2).
 *
 * Single source of truth for this data: the database seed inserts these rows
 * and the calculator tests use them, so the tests check the same numbers the
 * app runs on. The app itself reads lenders from the database, not from here.
 */
export const REFERENCE_LENDERS: LenderRules[] = [
  {
    id: 'lender-a',
    name: 'Lender A',
    interestRatePct: 6.09,
    assessmentBufferPct: 3.0,
    rentalIncomeSharePct: 80,
    creditCardCommitmentPct: 3.0,
    minLivingExpensesSingle: 2500,
    minLivingExpensesCouple: 3700,
    minLivingExpensesPerDependant: 900,
    maxDebtToIncome: 6,
  },
  {
    id: 'lender-b',
    name: 'Lender B',
    interestRatePct: 5.89,
    assessmentBufferPct: 3.0,
    rentalIncomeSharePct: 75,
    creditCardCommitmentPct: 3.8,
    minLivingExpensesSingle: 2700,
    minLivingExpensesCouple: 4000,
    minLivingExpensesPerDependant: 1000,
    maxDebtToIncome: 7,
  },
  {
    id: 'lender-c',
    name: 'Lender C',
    interestRatePct: 6.29,
    assessmentBufferPct: 2.5,
    rentalIncomeSharePct: 85,
    creditCardCommitmentPct: 3.0,
    minLivingExpensesSingle: 2400,
    minLivingExpensesCouple: 3500,
    minLivingExpensesPerDependant: 800,
    maxDebtToIncome: 6,
  },
];
