/** Display helpers. Formatting only; no maths happens in the browser. */

const aud = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});

const audCents = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** $935,000 */
export function formatCurrency(amount: number): string {
  return aud.format(amount);
}

/** $5,660.01 */
export function formatCurrencyCents(amount: number): string {
  return audCents.format(amount);
}

/**
 * 12800 → "12,800" (for inputs, no $ sign). Keeps every decimal that was typed,
 * so an input never shows a rounded value that differs from what will be sent
 * (6.095 stays 6.095, and the "at most 2 decimal places" error makes sense).
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-AU', { maximumFractionDigits: 10 }).format(value);
}

/** 6.09 → "6.09%", 3 → "3%" */
export function formatPercent(pct: number): string {
  return `${new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 }).format(pct)}%`;
}

/** "18 Dec 2026, 2:30 pm" */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );
}
