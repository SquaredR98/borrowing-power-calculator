import { describe, expect, it } from 'vitest';

import type { LenderResult } from '@bp/shared';

import { limitReason } from './limit';

/**
 * A lender result with only the fields limitReason reads; the rest don't matter here.
 */
function result(overrides: Partial<LenderResult>): LenderResult {
  return {
    maxBorrowing: 500_000,
    limitApplied: 'dti',
    negativeSurplus: false,
    rules: { maxDebtToIncome: 6 },
    ...overrides,
  } as LenderResult;
}

describe('limitReason', () => {
  it('blames zero gross income, not debts, when there is no income to lend agaisnt', () => {
    expect(limitReason(result({ maxBorrowing: 0, limitApplied: 'dti' }), 0)).toBe(
      'No gross income to lend against',
    );
  });
  it('blames debts when there is income but debts use up the DTI cap', () => {
    expect(limitReason(result({ maxBorrowing: 0, limitApplied: 'dti' }), 100_000)).toBe(
      'Existing debts already exceed the DTI cap',
    );
  });
  it('blames a tiny surplus when the servicing limit rounds down to $0', () => {
    expect(limitReason(result({ maxBorrowing: 0, limitApplied: 'servicing' }), 100_000)).toBe(
      'The monthly surplus is too small to support a loan',
    );
  });
  it('keeps the existing reasons for normal results', () => {
    expect(limitReason(result({ limitApplied: 'dti' }), 160_000)).toBe(
      'Capped at 6x gross income, less existing debts',
    );
    expect(limitReason(result({ limitApplied: 'servicing' }), 160_000)).toBe(
      'Capped by what the monthly surplus can repay',
    );
    expect(limitReason(result({ maxBorrowing: 0, negativeSurplus: true }), 160_000)).toBe(
      'Nothing left each month after expenses and debts',
    );
  });
});
