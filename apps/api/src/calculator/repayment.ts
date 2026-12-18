/**
 * The standard principal-and-interest (amortising) loan formula from the brief.
 *
 *   r = annual rate % ÷ 100 ÷ 12   (monthly rate)
 *   n = years × 12                  (number of monthly repayments)
 *
 *   Repayment = P × r / (1 − (1 + r)^−n)
 *   P_max     = Repayment × (1 − (1 + r)^−n) / r
 *
 * The second is just the first solved for P. Both handle a 0% rate, where
 * the formula would divide by zero: with no interest, P = repayment × n.
 */

function monthlyRate(annualRatePct: number): number {
  return annualRatePct / 100 / 12;
}

/** Monthly repayment on a loan of `principal` (unrounded). */
export function monthlyRepayment(
  principal: number,
  annualRatePct: number,
  termYears: number,
): number {
  const r = monthlyRate(annualRatePct);
  const n = termYears * 12;
  if (principal <= 0) return 0;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

/** Largest loan that a monthly repayment of `repayment` can pay off (unrounded). */
export function maxPrincipal(repayment: number, annualRatePct: number, termYears: number): number {
  const r = monthlyRate(annualRatePct);
  const n = termYears * 12;
  if (repayment <= 0) return 0;
  if (r === 0) return repayment * n;
  return (repayment * (1 - Math.pow(1 + r, -n))) / r;
}
