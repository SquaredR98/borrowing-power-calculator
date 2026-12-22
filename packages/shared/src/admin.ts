import { z } from 'zod';

import { numberError } from './client-input.js';
import type { LenderRules } from './lender.js';

/** Header that carries the admin token on requests that change lender rules. */
export const ADMIN_TOKEN_HEADER = 'x-admin-token';

/**
 * A rule value with readable errors. The database stores rules as Decimal(5,2) or
 * Decimal(12,2): two decimal places. A third decimal is rejected instead of being
 * rounded silently by the database (6.095 would otherwise be stored as 6.10).
 */
const rule = (label: string, max: number) =>
  z
    .number({ error: numberError(label) })
    .min(0, `${label} can't be negative`)
    .max(max, `${label} must be ${max.toLocaleString('en-AU')} or less`)
    .refine((v) => Number(v.toFixed(2)) === v, { message: 'At most 2 decimal places' });

/** The editable rules of a lender (everything except its id). */
export const LenderUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60, 'At most 60 characters'),
  interestRatePct: rule('Interest rate', 30),
  assessmentBufferPct: rule('Assessment buffer', 10),
  rentalIncomeSharePct: rule('Rental income share', 100),
  creditCardCommitmentPct: rule('Credit card loading', 100),
  minLivingExpensesSingle: rule('Minimum for a single', 1_000_000),
  minLivingExpensesCouple: rule('Minimum for a couple', 1_000_000),
  minLivingExpensesPerDependant: rule('Minimum per dependant', 1_000_000),
  maxDebtToIncome: rule('Maximum DTI', 20),
  /** Retired lenders (false) stay in the database but are left out of calculations. */
  isActive: z.boolean().default(true),
  /** Display order: lower first. */
  sortOrder: z
    .number({ error: numberError('Display order') })
    .int('Display order must be a whole number')
    .min(0, "Display order can't be negative")
    .max(999, 'Display order must be 999 or less')
    .default(0),
});

/** A new lender: the rules plus a permanent id, e.g. "lender-d". The id appears in URLs. */
export const LenderCreateSchema = LenderUpdateSchema.extend({
  id: z
    .string()
    .trim()
    .min(1, 'Id is required')
    .max(40, 'At most 40 characters')
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      'Lowercase letters, numbers and single dashes, e.g. lender-d',
    ),
});

/** The id in /api/admin/lenders/:id. */
export const LenderIdSchema = z.string().regex(/^[a-z0-9-]{1,40}$/, 'Invalid lender id');

export type LenderUpdate = z.input<typeof LenderUpdateSchema>;
export type LenderCreate = z.input<typeof LenderCreateSchema>;

/** A lender as the admin screen sees it: its rules plus status and order. */
export interface AdminLender extends LenderRules {
  isActive: boolean;
  sortOrder: number;
  updatedAt: string;
}
