import { z } from 'zod';

/**
 * One lender's assessment rules (brief section 2).
 *
 * Every percentage is stored the way the brief writes it: 6.09 means 6.09%,
 * 80 means 80%. The calculator converts to fractions where needed.
 * Rules live in the database, so adding a lender is a data change, not a code change.
 */
export const LenderRulesSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, 'Name is required'),
  /** Actual interest rate, e.g. 6.09. Used for the repayment shown to the client. */
  interestRatePct: z.number().min(0).max(30),
  /** Added to the interest rate when testing serviceability, e.g. 3.0. */
  assessmentBufferPct: z.number().min(0).max(10),
  /** Share of rental income the lender counts, e.g. 80. */
  rentalIncomeSharePct: z.number().min(0).max(100),
  /** Monthly commitment assumed per dollar of credit card limit, e.g. 3.0 (% of limit). */
  creditCardCommitmentPct: z.number().min(0).max(100),
  /** Minimum monthly living expenses for a single applicant. */
  minLivingExpensesSingle: z.number().min(0),
  /** Minimum monthly living expenses for a couple. */
  minLivingExpensesCouple: z.number().min(0),
  /** Extra minimum monthly living expenses for each dependant. */
  minLivingExpensesPerDependant: z.number().min(0),
  /** Maximum debt-to-income multiple, e.g. 6 means 6× gross annual income. */
  maxDebtToIncome: z.number().min(0).max(20),
});

export type LenderRules = z.infer<typeof LenderRulesSchema>;
