import { z } from 'zod';

/**
 * The client details a broker enters (brief section 1). All amounts are AUD.
 *
 * This one schema is used in two places:
 *  - the web form, to show field errors as the broker types;
 *  - the API, to reject bad requests (the API never trusts the browser).
 *
 * To add a new input: add it here, use it in the calculator, add a form field.
 */

/** Upper bound for any dollar amount. Stops typos like 1e12 producing nonsense. */
export const MAX_AMOUNT = 100_000_000;

/** "is required" when the field was left blank, "must be a number" for anything else. */
const numberError = (label: string) => (issue: { input: unknown }) =>
  issue.input === undefined ? `${label} is required` : `${label} must be a number`;

const money = (label: string) =>
  z
    .number({ error: numberError(label) })
    .finite(`${label} must be a number`)
    .min(0, `${label} can't be negative`)
    .max(MAX_AMOUNT, `${label} looks too large`);

export const APPLICANT_TYPES = ['single', 'couple'] as const;
export type ApplicantType = (typeof APPLICANT_TYPES)[number];

export const ClientInputSchema = z.object({
  applicantType: z.enum(APPLICANT_TYPES, { error: 'Choose single or couple' }),
  dependants: z
    .number({ error: numberError('Dependants') })
    .int('Dependants must be a whole number')
    .min(0, "Dependants can't be negative")
    .max(20, 'Dependants must be 20 or fewer'),
  /** Net (after-tax) income of all applicants, per month. */
  netMonthlyIncome: money('Net monthly income'),
  /** Gross (before-tax) income of all applicants, per year. Used for the DTI limit. */
  grossAnnualIncome: money('Gross annual income'),
  /** Rent received from investment properties, per month. */
  rentalMonthlyIncome: money('Rental income'),
  /** Living expenses the client declares, per month. */
  declaredMonthlyExpenses: money('Declared living expenses'),
  /** Repayments on existing debts (car, personal, other home loans), per month. */
  existingMonthlyRepayments: money('Existing loan repayments'),
  /** Total outstanding balance of existing debts. */
  existingLoanBalances: money('Existing loan balances'),
  /** Sum of all credit card limits (the limit, not the amount owed). */
  creditCardLimits: money('Credit card limits'),
  loanTermYears: z
    .number({ error: numberError('Loan term') })
    .int('Loan term must be whole years')
    .min(1, 'Loan term must be at least 1 year')
    .max(40, 'Loan term must be 40 years or fewer')
    .default(30),
});

/** Validated client input, as the calculator receives it. */
export type ClientInput = z.output<typeof ClientInputSchema>;
/** Input before defaults are applied (loanTermYears is optional). */
export type ClientInputDraft = z.input<typeof ClientInputSchema>;
