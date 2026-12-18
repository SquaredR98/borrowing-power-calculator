/**
 * Guardrail for "the AI must not do the maths itself".
 *
 * After the model answers, every amount in its text is checked against the
 * numbers it was given (scenario + tool results). Anything that doesn't match
 * is reported back to the UI as unverified, so the broker sees a warning
 * instead of silently trusting a number the model made up or calculated.
 */

/** Matches "$935,000", "-$5,000", "9.09%", "$1.2M", "935k", "12800". */
const NUMBER_PATTERN = /([-+]?)(\$?)(\d[\d,]*(?:\.\d+)?)\s?(k|K|m|M|million)?\b(%?)/g;

/** Every number found anywhere in the given values (objects, arrays, strings). */
export function collectKnownNumbers(...sources: unknown[]): Set<number> {
  const known = new Set<number>();
  const visit = (v: unknown): void => {
    if (typeof v === 'number' && Number.isFinite(v)) known.add(Math.abs(v));
    else if (typeof v === 'string') for (const t of extractNumbers(v)) known.add(t.value);
    else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === 'object') Object.values(v).forEach(visit);
  };
  sources.forEach(visit);
  return known;
}

interface FoundNumber {
  text: string;
  value: number;
  isMoney: boolean;
  isPercent: boolean;
  approximate: boolean;
  hasCents: boolean;
}

export function extractNumbers(text: string): FoundNumber[] {
  const found: FoundNumber[] = [];
  for (const m of text.matchAll(NUMBER_PATTERN)) {
    const [whole, , dollar, digits, suffix, percent] = m;
    let value = Number(digits.replace(/,/g, ''));
    if (!Number.isFinite(value)) continue;
    if (suffix === 'k' || suffix === 'K') value *= 1_000;
    if (suffix === 'm' || suffix === 'M' || suffix === 'million') value *= 1_000_000;
    found.push({
      text: whole.trim(),
      value,
      isMoney: dollar === '$',
      isPercent: percent === '%',
      approximate: Boolean(suffix),
      hasCents: digits.includes('.'),
    });
  }
  return found;
}

/**
 * Numbers in `reply` that can't be traced to `known`. Only amounts that
 * matter are checked: dollar amounts, percentages, and plain numbers of
 * 1,000 or more (so "2 dependants" or "30 years" are ignored).
 */
export function findUnverifiedNumbers(reply: string, known: Set<number>): string[] {
  const knownValues = [...known];
  const matches = (n: FoundNumber) =>
    knownValues.some((k) => {
      if (n.approximate) return Math.abs(k - n.value) <= Math.max(1, k * 0.01); // "$1.1M" ≈ 1,094,282
      if (n.hasCents) return Math.abs(k - n.value) < 0.006;
      return Math.abs(k - n.value) <= 0.5; // whole dollars quoted from an unrounded figure
    });

  const unverified = extractNumbers(reply)
    .filter((n) => n.isMoney || n.isPercent || n.value >= 1000)
    .filter((n) => !matches(n))
    .map((n) => n.text);
  return [...new Set(unverified)];
}
