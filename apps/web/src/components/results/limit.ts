import type { LenderResult } from '@bp/shared';

/** Plain-English label for what capped this lender's number. */
export function limitLabel(r: LenderResult): string {
  if (r.negativeSurplus) return 'No surplus';
  return r.limitApplied === 'dti' ? 'DTI limit' : 'Servicing limit';
}

/** One-line reason, shown under the headline number. */
export function limitReason(r: LenderResult): string {
  if (r.negativeSurplus) return 'Nothing left each month after expenses and debts';
  if (r.maxBorrowing === 0) return 'Existing debts already exceed the DTI cap';
  return r.limitApplied === 'dti'
    ? `Capped at ${r.rules.maxDebtToIncome}× gross income, less existing debts`
    : 'Capped by what the monthly surplus can repay';
}
