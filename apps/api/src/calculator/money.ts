/**
 * Rounding helpers. Kept separate so every rounding rule is in one place.
 *
 * Why the EPSILON: binary floating point can't represent most decimals exactly,
 * e.g. 1.005 is stored as 1.00499999... and would round down. Nudging by
 * Number.EPSILON before rounding fixes these edge cases for cent values.
 */

/** Round to the nearest cent (half up). Used for monthly repayments. */
export function roundToCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Round DOWN to the nearest $1,000 (brief step 5). Negative amounts become 0.
 *
 * We round to cents first so a value like 934,999.9999999 (float noise from a
 * true 935,000) is treated as 935,000 rather than dropping to 934,000.
 */
export function floorToThousand(amount: number): number {
  if (amount <= 0) return 0;
  return Math.floor(roundToCents(amount) / 1000) * 1000;
}
