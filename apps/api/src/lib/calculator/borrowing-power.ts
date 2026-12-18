import type { BorrowingComparison, ClientInput, LenderResult, LenderRules } from '@bp/shared';

import { floorToThousand, roundToCents } from './money.js';
import { maxPrincipal, monthlyRepayment } from './repayment.js';

/**
 * Borrowing power calculator (brief section 3).
 *
 * Pure functions only: no NestJS, no database, no I/O. That makes the maths
 * easy to read, easy to unit test, and reusable by the AI assistant's tool.
 * Each exported step function matches one numbered step in the brief.
 *
 * All values are monthly unless the name says otherwise.
 */

/** Step 1a: the lender's minimum living expenses for this household. */
export function minimumLivingExpenses(input: ClientInput, lender: LenderRules): number {
  const base =
    input.applicantType === 'couple'
      ? lender.minLivingExpensesCouple
      : lender.minLivingExpensesSingle;
  return base + lender.minLivingExpensesPerDependant * input.dependants;
}

/** Step 1: higher of declared expenses and the lender's minimum. */
export function livingExpensesUsed(input: ClientInput, lender: LenderRules): number {
  return Math.max(input.declaredMonthlyExpenses, minimumLivingExpenses(input, lender));
}

/** Step 2 part: rental income after the lender's shading. */
export function rentalIncomeCounted(input: ClientInput, lender: LenderRules): number {
  return input.rentalMonthlyIncome * (lender.rentalIncomeSharePct / 100);
}

/** Step 2 part: monthly commitment assumed on credit card limits. */
export function creditCardCommitment(input: ClientInput, lender: LenderRules): number {
  return input.creditCardLimits * (lender.creditCardCommitmentPct / 100);
}

/** Step 2: money left each month to repay a new loan. Can be negative. */
export function monthlySurplus(input: ClientInput, lender: LenderRules): number {
  return (
    input.netMonthlyIncome +
    rentalIncomeCounted(input, lender) -
    livingExpensesUsed(input, lender) -
    input.existingMonthlyRepayments -
    creditCardCommitment(input, lender)
  );
}

/** Step 3: interest rate the servicing test uses. */
export function assessmentRatePct(lender: LenderRules): number {
  return lender.interestRatePct + lender.assessmentBufferPct;
}

/** Step 3: largest loan the surplus can repay at the assessment rate. $0 if surplus ≤ 0. */
export function servicingLimit(input: ClientInput, lender: LenderRules): number {
  return maxPrincipal(
    monthlySurplus(input, lender),
    assessmentRatePct(lender),
    input.loanTermYears,
  );
}

/** Step 4: gross annual income × max DTI − existing balances. Can be negative. */
export function dtiLimit(input: ClientInput, lender: LenderRules): number {
  return input.grossAnnualIncome * lender.maxDebtToIncome - input.existingLoanBalances;
}

/** Steps 1–6 for one lender, with every intermediate value kept for explanation. */
export function calculateForLender(input: ClientInput, lender: LenderRules): LenderResult {
  const surplus = monthlySurplus(input, lender);
  const servicing = servicingLimit(input, lender);
  const dti = dtiLimit(input, lender);

  // Step 5. Ties go to servicing (an assumption: the brief doesn't say).
  const limitApplied = servicing <= dti ? 'servicing' : 'dti';
  const maxBorrowing = floorToThousand(Math.min(servicing, dti));

  // Step 6: at the actual rate, no buffer.
  const repayment = roundToCents(
    monthlyRepayment(maxBorrowing, lender.interestRatePct, input.loanTermYears),
  );

  const minimum = minimumLivingExpenses(input, lender);
  return {
    lenderId: lender.id,
    lenderName: lender.name,
    rules: lender,
    minimumLivingExpenses: minimum,
    livingExpensesUsed: livingExpensesUsed(input, lender),
    usedLenderMinimum: minimum > input.declaredMonthlyExpenses,
    rentalIncomeCounted: rentalIncomeCounted(input, lender),
    creditCardCommitment: creditCardCommitment(input, lender),
    monthlySurplus: surplus,
    assessmentRatePct: assessmentRatePct(lender),
    servicingLimit: servicing,
    dtiLimit: dti,
    maxBorrowing,
    limitApplied,
    negativeSurplus: surplus <= 0,
    monthlyRepayment: repayment,
  };
}

/** Run every lender and mark which one(s) lend the most. */
export function compareLenders(input: ClientInput, lenders: LenderRules[]): BorrowingComparison {
  const results = lenders.map((lender) => calculateForLender(input, lender));
  const best = Math.max(0, ...results.map((r) => r.maxBorrowing));
  const bestLenderIds =
    best > 0 ? results.filter((r) => r.maxBorrowing === best).map((r) => r.lenderId) : [];
  return { results, bestLenderIds };
}
