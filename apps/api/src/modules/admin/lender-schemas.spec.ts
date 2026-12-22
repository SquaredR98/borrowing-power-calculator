import { LenderCreateSchema, LenderUpdateSchema } from '@bp/shared';

import { REFERENCE_LENDERS } from '../../data/seed/reference-lenders.js';

const { id, ...rules } = REFERENCE_LENDERS[0];

describe('lender admin schemas', () => {
  it('accepts the reference rules and fills the defaults', () => {
    expect(LenderUpdateSchema.parse(rules)).toEqual({ ...rules, isActive: true, sortOrder: 0 });
  });

  it.each([6.09, 0.1, 999_999.99, 1_000_000])('accepts %s (at most 2 decimals)', (v) => {
    expect(LenderUpdateSchema.safeParse({ ...rules, minLivingExpensesSingle: v }).success).toBe(
      true,
    );
  });

  it.each([6.095, 0.001])('rejects %s (a third decimal would be rounded by the database)', (v) => {
    const result = LenderUpdateSchema.safeParse({ ...rules, interestRatePct: v });
    expect(result.error?.issues[0]?.message).toBe('At most 2 decimal places');
  });

  it.each(['lender-d', 'acme-bank-2'])('accepts the id %s', (v) => {
    expect(LenderCreateSchema.safeParse({ ...rules, id: v }).success).toBe(true);
  });

  it.each(['Lender-D', 'lender d', '-lender', 'lender--d', '', 'a/b'])(
    'rejects the id "%s"',
    (v) => {
      expect(LenderCreateSchema.safeParse({ ...rules, id: v }).success).toBe(false);
    },
  );

  it('trims the name and refuses a blank one', () => {
    expect(LenderUpdateSchema.parse({ ...rules, name: '  Acme  ' }).name).toBe('Acme');
    expect(LenderUpdateSchema.safeParse({ ...rules, name: '   ' }).success).toBe(false);
  });

  it('keeps the original id out of updates', () => {
    expect(id).toBe('lender-a');
    expect(LenderUpdateSchema.parse({ ...rules, id: 'x' })).not.toHaveProperty('id');
  });
});
