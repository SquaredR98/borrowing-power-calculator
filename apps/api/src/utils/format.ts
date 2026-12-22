import type { LenderResult } from '@bp/shared';

/**
 * Formatting for text the model reads. Amounts are given to the model already
 * formatted ("$935,000") so it copies them instead of doing arithmetic.
 */

const whole = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  minimumFractionDigits: 2,
});

/** 935000 → "$935,000"; with cents: 5660.01 → "$5,660.01". */
export function money(amount: number, withCents = false): string {
  return (withCents ? cents : whole).format(amount);
}

const plain = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 });

/** 6.09 → "6.09%", 3 → "3%". */
export function percent(pct: number): string {
  return `${plain.format(pct)}%`;
}

/** 38000 → "+$38,000"; -5000 → "-$5,000"; 0 → "+$0". */
export function signedMoney(amount: number): string {
  return `${amount < 0 ? '-' : '+'}${whole.format(Math.abs(amount))}`;
}

export function limitLabel(r: Pick<LenderResult, 'negativeSurplus' | 'limitApplied'>): string {
  if (r.negativeSurplus) return 'no surplus (servicing)';
  return r.limitApplied === 'dti' ? 'DTI limit' : 'servicing limit';
}
