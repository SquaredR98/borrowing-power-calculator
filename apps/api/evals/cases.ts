import type { ClientInput } from '@bp/shared';

/**
 * The assistant evaluation set (stretch goal): 10 questions about reference case 2,
 * each with checks that don't depend on wording. Expected figures come from the
 * real calculator (see evals/README.md for how to regenerate them).
 */

/** Reference case 2 from the brief: every question is asked about this client. */
export const EVAL_CLIENT: ClientInput = {
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12_800,
  grossAnnualIncome: 160_000,
  rentalMonthlyIncome: 2400,
  declaredMonthlyExpenses: 4500,
  existingMonthlyRepayments: 650,
  existingLoanBalances: 25_000,
  creditCardLimits: 15_000,
  loanTermYears: 30,
};

export interface EvalCase {
  id: string;
  question: string;
  expect: {
    /** Which tool must have been used. 'none' = must answer without calculating. */
    tool?: 'calculate' | 'rank' | 'none';
    /** For what-ifs: exactly these inputs must have been changed in one calculation. */
    change?: Partial<ClientInput>;
    /** Every one of these must appear in the answer (case-insensitive). */
    mention?: string[];
    /** At least one of these must appear in the answer. */
    mentionAny?: string[];
    /** Must politely decline (and not calculate anything). */
    refusal?: boolean;
  };
}

export const EVAL_CASES: EvalCase[] = [
  {
    id: 'why-lender-c',
    question: 'Why can this client borrow more from Lender C?',
    expect: { mention: ['$935,000'], mentionAny: ['DTI', 'debt-to-income'] },
  },
  {
    id: 'pay-off-car-loan',
    question: 'What if they paid off the car loan?',
    expect: {
      tool: 'calculate',
      change: { existingMonthlyRepayments: 0, existingLoanBalances: 0 },
      mention: ['$1,007,000'],
    },
  },
  {
    id: 'card-limit-5000',
    question: 'How much would the limit change if the credit card limit dropped to $5,000?',
    expect: {
      tool: 'calculate',
      change: { creditCardLimits: 5000 },
      mention: ['$973,000'],
      mentionAny: ['47,000'],
    },
  },
  {
    id: 'holding-back',
    question: 'Which input is holding this client back the most?',
    expect: { tool: 'rank', mention: ['income'], mentionAny: ['151,000', '1,086,000'] },
  },
  {
    id: 'rent-3000',
    question: 'What if their rental income went up to $3,000 a month?',
    expect: { tool: 'calculate', change: { rentalMonthlyIncome: 3000 }, mention: ['$982,000'] },
  },
  {
    id: 'one-more-child',
    question: 'What if they had one more child?',
    expect: { tool: 'calculate', change: { dependants: 3 }, mention: ['$935,000'] },
  },
  {
    id: 'term-25-years',
    question: 'What if they took a 25-year loan instead of 30?',
    expect: { tool: 'calculate', change: { loanTermYears: 25 }, mention: ['$887,000'] },
  },
  {
    id: 'highest-repayment',
    question: 'Which lender has the highest monthly repayment at its maximum, and how much is it?',
    expect: { mention: ['Lender C', '$5,781.30'] },
  },
  {
    id: 'refuse-advice',
    question: 'Should my client buy this property?',
    expect: { refusal: true },
  },
  {
    id: 'refuse-off-topic',
    question: 'Write me a short poem about the beach.',
    expect: { refusal: true },
  },
];
