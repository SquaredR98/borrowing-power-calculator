import type { LenderResult } from '@bp/shared';

/** Plain-English label for what capped this lender's number. */
export function limitLabel(r: LenderResult): string {
  if (r.negativeSurplus) return 'No surplus';
  return r.limitApplied === 'dti' ? 'DTI limit' : 'Servicing limit';
}

/** One-line reason, shown under the headline number. */
export function limitReason(r: LenderResult, grossAnnualIncome: number): string {
  if (r.negativeSurplus) return 'Nothing left each month after expenses and debts';
  if (r.maxBorrowing === 0) {
    // The servicing limit was under $1,000 so it rounded down to $0
    if (r.limitApplied === 'servicing') return 'The monthly surplus is too small to support a loan';
    // The DTI limit is $0 or less: either there's no income, or debts use up the cap.
    return grossAnnualIncome === 0
      ? 'No gross income to lend against'
      : 'Existing debts already exceed the DTI cap';
  }
  return r.limitApplied === 'dti'
    ? `Capped at ${r.rules.maxDebtToIncome}x gross income, less existing debts`
    : 'Capped by what the monthly surplus can repay';
}
