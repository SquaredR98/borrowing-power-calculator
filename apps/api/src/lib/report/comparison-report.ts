import type { BorrowingComparison, ClientInput, LenderResult } from '@bp/shared';

import { money, percent } from '../../utils/format.js';

/**
 * The content of the PDF report, as plain strings: what to say, not how to draw it.
 *
 * Kept separate from the PDF drawing (pdf-renderer.ts) so every figure can be
 * unit-tested as text. Nothing here calculates: every number comes from the
 * calculator's results and is only formatted.
 *
 * Amounts are formatted exactly as on the results screen (whole dollars; cents only
 * for the repayment), so the PDF and the screen always agree.
 *
 * Text uses only characters the PDF's built-in fonts can draw (Latin-1, e.g. "×"):
 * "-" rather than the Unicode minus "−", and plain spaces.
 */

export interface ReportRow {
  label: string;
  /** One value per lender, in the same order as `lenders`. */
  values: string[];
  /** 'total' = a subtotal line; 'final' = the headline result. */
  kind?: 'total' | 'final';
  /** Per lender: true where this row is the limit that set the maximum. */
  applied?: boolean[];
}

export interface ReportSection {
  title: string;
  rows: ReportRow[];
}

export interface ComparisonReport {
  title: string;
  /** The saved scenario's name, or "Unsaved calculation". */
  subtitle: string;
  /** e.g. "22 Dec 2026, 2:30 pm AEDT". */
  generatedAt: string;
  summary: { heading: string; text: string };
  client: { label: string; value: string }[];
  lenders: { name: string; best: boolean }[];
  /** The brief's steps, lender by lender. */
  sections: ReportSection[];
  /** The rules each lender applied (a snapshot taken at calculation time). */
  rules: ReportSection;
  footnotes: string[];
}

export interface ReportSource {
  input: ClientInput;
  comparison: BorrowingComparison;
  /** Scenario name, when the calculation has been saved. */
  name?: string;
  generatedAt: Date;
}

/** Brokers are in Australia; the server may run in UTC, so the time zone is explicit. */
const dateTime = new Intl.DateTimeFormat('en-AU', {
  // dateStyle/timeStyle can't be combined with timeZoneName, so the parts are spelled out.
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Australia/Sydney',
  timeZoneName: 'short',
});

/** "Lender A and Lender C"; three or more: "Lender A, Lender C and Lender D". */
const andList = new Intl.ListFormat('en-AU', { style: 'long', type: 'conjunction' });

/** Intl may use narrow/no-break spaces ("2:30 pm"), which the PDF fonts can't draw. */
const plainSpaces = (s: string) => s.replace(/[  ]/g, ' ');

export function buildComparisonReport({
  input,
  comparison,
  name,
  generatedAt,
}: ReportSource): ComparisonReport {
  const results = comparison.results;
  const each = (f: (r: LenderResult) => string) => results.map(f);
  const same = (v: string) => results.map(() => v);
  const isBest = (r: LenderResult) => comparison.bestLenderIds.includes(r.lenderId);

  return {
    title: 'Borrowing power comparison',
    subtitle: name?.trim() || 'Unsaved calculation',
    generatedAt: plainSpaces(dateTime.format(generatedAt)),
    summary: summarise(comparison),
    client: clientDetails(input),
    lenders: results.map((r) => ({ name: r.lenderName, best: isBest(r) })),
    sections: [
      {
        title: '1. Living expenses (monthly)',
        rows: [
          { label: 'Lender minimum', values: each((r) => money(r.minimumLivingExpenses)) },
          { label: 'Declared by client', values: same(money(input.declaredMonthlyExpenses)) },
          {
            label: 'Used (higher of the two)',
            values: each((r) => money(r.livingExpensesUsed)),
            kind: 'total',
          },
        ],
      },
      {
        title: '2. Monthly surplus',
        rows: [
          { label: 'Net income', values: same(money(input.netMonthlyIncome)) },
          { label: '+ Rental income counted', values: each((r) => money(r.rentalIncomeCounted)) },
          { label: '- Living expenses used', values: each((r) => money(r.livingExpensesUsed)) },
          { label: '- Existing repayments', values: same(money(input.existingMonthlyRepayments)) },
          {
            label: '- Credit card commitment',
            values: each((r) => money(r.creditCardCommitment)),
          },
          {
            label: '= Monthly surplus',
            values: each((r) => money(r.monthlySurplus)),
            kind: 'total',
          },
        ],
      },
      {
        title: '3-5. Limits',
        rows: [
          { label: 'Assessment rate', values: each((r) => percent(r.assessmentRatePct)) },
          {
            label: 'Servicing limit',
            values: each((r) => money(r.servicingLimit)),
            applied: results.map((r) => r.limitApplied === 'servicing'),
          },
          {
            label: 'DTI limit',
            values: each((r) => money(r.dtiLimit)),
            applied: results.map((r) => r.limitApplied === 'dti'),
          },
          { label: 'Limit applied', values: each(limitText) },
          { label: 'Maximum borrowing', values: each((r) => money(r.maxBorrowing)), kind: 'final' },
        ],
      },
      {
        title: '6. Repayment',
        rows: [
          {
            label: 'Monthly repayment',
            values: each((r) => money(r.monthlyRepayment, true)),
            kind: 'final',
          },
        ],
      },
    ],
    rules: {
      title: 'Lender rules used',
      rows: [
        { label: 'Interest rate', values: each((r) => percent(r.rules.interestRatePct)) },
        {
          label: 'Assessment buffer',
          values: each((r) => `+${percent(r.rules.assessmentBufferPct)}`),
        },
        {
          label: 'Rental income counted',
          values: each((r) => percent(r.rules.rentalIncomeSharePct)),
        },
        {
          label: 'Credit card loading (monthly)',
          values: each((r) => `${percent(r.rules.creditCardCommitmentPct)} of limit`),
        },
        {
          label: 'Living minimum: single',
          values: each((r) => money(r.rules.minLivingExpensesSingle)),
        },
        {
          label: 'Living minimum: couple',
          values: each((r) => money(r.rules.minLivingExpensesCouple)),
        },
        {
          label: 'Living minimum: per dependant',
          values: each((r) => money(r.rules.minLivingExpensesPerDependant)),
        },
        { label: 'Maximum debt-to-income', values: each((r) => `${r.rules.maxDebtToIncome}×`) },
      ],
    },
    footnotes: [
      "Calculated on the server with each lender's rules at the time shown. Maximum borrowing is the lower of the servicing and DTI limits, rounded down to the nearest $1,000.",
      'The servicing limit uses the assessment rate (interest rate plus buffer); the monthly repayment uses the actual interest rate.',
      'An estimate to support a conversation with the client: not a loan offer, a credit decision or financial advice.',
    ],
  };
}

/** The same wording as the results screen's summary. */
function summarise(comparison: BorrowingComparison): ComparisonReport['summary'] {
  const best = comparison.results.filter((r) => comparison.bestLenderIds.includes(r.lenderId));
  if (best.length === 0) {
    const allNegative = comparison.results.every((r) => r.negativeSurplus);
    return {
      heading: 'No lender can offer a loan',
      text: allNegative
        ? 'Every lender finds no monthly surplus after expenses and existing debts.'
        : 'Existing debts or income limits leave nothing to lend.',
    };
  }
  return {
    heading: best.length > 1 ? 'Highest offers (tied)' : 'Highest offer',
    text: `${andList.format(best.map((r) => r.lenderName))}: ${money(best[0].maxBorrowing)}`,
  };
}

function limitText(r: LenderResult): string {
  if (r.negativeSurplus) return 'No surplus';
  return r.limitApplied === 'dti' ? 'DTI limit' : 'Servicing limit';
}

function clientDetails(input: ClientInput): ComparisonReport['client'] {
  const perMonth = (v: number) => `${money(v)} / month`;
  return [
    { label: 'Applicants', value: input.applicantType === 'couple' ? 'Couple' : 'Single' },
    { label: 'Dependants', value: String(input.dependants) },
    { label: 'Net income', value: perMonth(input.netMonthlyIncome) },
    { label: 'Gross income', value: `${money(input.grossAnnualIncome)} / year` },
    { label: 'Rental income', value: perMonth(input.rentalMonthlyIncome) },
    { label: 'Declared living expenses', value: perMonth(input.declaredMonthlyExpenses) },
    { label: 'Existing loan repayments', value: perMonth(input.existingMonthlyRepayments) },
    { label: 'Existing loan balances', value: money(input.existingLoanBalances) },
    { label: 'Credit card limits', value: money(input.creditCardLimits) },
    { label: 'Loan term', value: `${input.loanTermYears} years` },
  ];
}
