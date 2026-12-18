import type { LenderRules } from './lender.js';

/**
 * What the calculator returns for one lender (brief section 3, steps 1–6).
 * Every intermediate value is included so the UI and the AI assistant can
 * explain *why* a lender's number is what it is.
 */
export type LimitApplied = 'servicing' | 'dti';

export interface LenderResult {
  lenderId: string;
  lenderName: string;
  /** The rules this result was calculated with (a snapshot, so saved results stay explainable). */
  rules: LenderRules;

  /** Step 1: the lender's minimum for this household (base + dependants). */
  minimumLivingExpenses: number;
  /** Step 1: higher of declared expenses and the lender's minimum. */
  livingExpensesUsed: number;
  /** True when the lender's minimum replaced the declared figure. */
  usedLenderMinimum: boolean;

  /** Step 2 parts, so the surplus can be explained line by line. */
  rentalIncomeCounted: number;
  creditCardCommitment: number;
  /** Step 2: money left each month to service a new loan. Can be negative. */
  monthlySurplus: number;

  /** Step 3: interest rate + buffer used for the servicing test. */
  assessmentRatePct: number;
  /** Step 3: largest loan the surplus can repay at the assessment rate. 0 if surplus ≤ 0. */
  servicingLimit: number;
  /** Step 4: gross income × max DTI − existing balances. Can be negative. */
  dtiLimit: number;

  /** Step 5: lower of the two limits, floored at 0, rounded down to $1,000. */
  maxBorrowing: number;
  /** Which limit set the maximum. Ties go to 'servicing'. */
  limitApplied: LimitApplied;
  /** True when the surplus was zero or negative, so nothing can be lent. */
  negativeSurplus: boolean;

  /** Step 6: repayment on maxBorrowing at the actual rate, rounded to the cent. */
  monthlyRepayment: number;
}

export interface BorrowingComparison {
  results: LenderResult[];
  /**
   * Lender(s) offering the highest maximum. More than one when tied
   * (e.g. reference case 2, A and C both $935,000). Empty when every lender is $0.
   */
  bestLenderIds: string[];
}
