import { Prisma } from '../generated/prisma/client.js';
import type { Lender } from '../generated/prisma/client.js';
import { REFERENCE_LENDERS } from './reference-lenders.js';
import { toLenderRules } from './lender.mapper.js';

describe('toLenderRules', () => {
  it('turns a database row (Decimals) back into the exact rules that were seeded', () => {
    const { id, ...rules } = REFERENCE_LENDERS[0];
    const decimals = Object.fromEntries(
      Object.entries(rules).map(([k, v]) => [k, typeof v === 'number' ? new Prisma.Decimal(v) : v]),
    );
    const row = {
      id,
      ...decimals,
      isActive: true,
      sortOrder: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as Lender;

    expect(toLenderRules(row)).toEqual(REFERENCE_LENDERS[0]);
  });
});
