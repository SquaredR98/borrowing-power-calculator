import { ClientInputSchema, type ClientInput } from '@bp/shared';

import { REFERENCE_LENDERS } from '../../data/seed/reference-lenders.js';
import { compareLenders } from '../calculator/borrowing-power.js';
import { buildComparisonReport, type ComparisonReport } from './comparison-report.js';

/** Reference case 2 from the brief: A and C tie at $935,000, B is capped by servicing. */
const CASE_2 = ClientInputSchema.parse({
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
});

/** 03:30 UTC = 2:30 pm in Sydney (daylight saving, AEDT). */
const AT = new Date('2026-12-22T03:30:00Z');

function report(input: ClientInput = CASE_2, name?: string): ComparisonReport {
  return buildComparisonReport({
    input,
    comparison: compareLenders(input, REFERENCE_LENDERS),
    name,
    generatedAt: AT,
  });
}

const row = (r: ComparisonReport, label: string) =>
  [...r.sections, r.rules].flatMap((s) => s.rows).find((x) => x.label === label)!;

/** Every string in the report, for the character check. */
function allText(r: ComparisonReport): string[] {
  return [
    r.title,
    r.subtitle,
    r.generatedAt,
    r.summary.heading,
    r.summary.text,
    ...r.client.flatMap((c) => [c.label, c.value]),
    ...r.lenders.map((l) => l.name),
    ...[...r.sections, r.rules].flatMap((s) => [
      s.title,
      ...s.rows.flatMap((x) => [x.label, ...x.values]),
    ]),
    ...r.footnotes,
  ];
}

describe('buildComparisonReport', () => {
  it('headlines the tied best lenders, as the results screen does', () => {
    const r = report(CASE_2, 'Nguyen family');
    expect(r.subtitle).toBe('Nguyen family');
    expect(r.summary).toEqual({
      heading: 'Highest offers (tied)',
      text: 'Lender A and Lender C: $935,000',
    });
    expect(r.lenders).toEqual([
      { name: 'Lender A', best: true },
      { name: 'Lender B', best: false },
      { name: 'Lender C', best: true },
    ]);
  });

  it("shows the calculator's figures for every step, formatted like the screen", () => {
    const r = report();
    expect(row(r, 'Used (higher of the two)').values).toEqual(['$5,500', '$6,000', '$5,100']);
    expect(row(r, '+ Rental income counted').values).toEqual(['$1,920', '$1,800', '$2,040']);
    expect(row(r, '= Monthly surplus').values).toEqual(['$8,120', '$7,380', '$8,640']);
    expect(row(r, 'Assessment rate').values).toEqual(['9.09%', '8.89%', '8.79%']);
    expect(row(r, 'Maximum borrowing').values).toEqual(['$935,000', '$926,000', '$935,000']);
    expect(row(r, 'Monthly repayment').values).toEqual(['$5,660.01', '$5,486.52', '$5,781.30']);
  });

  it('marks which limit applied for each lender', () => {
    const r = report();
    expect(row(r, 'Servicing limit').applied).toEqual([false, true, false]);
    expect(row(r, 'DTI limit').applied).toEqual([true, false, true]);
    expect(row(r, 'Limit applied').values).toEqual(['DTI limit', 'Servicing limit', 'DTI limit']);
  });

  it('includes the rules each lender used', () => {
    const r = report();
    expect(row(r, 'Interest rate').values).toEqual(['6.09%', '5.89%', '6.29%']);
    expect(row(r, 'Maximum debt-to-income').values).toEqual(['6×', '7×', '6×']);
  });

  it('lists all ten client inputs', () => {
    const r = report();
    expect(r.client).toHaveLength(10);
    expect(r.client).toContainEqual({ label: 'Applicants', value: 'Couple' });
    expect(r.client).toContainEqual({ label: 'Gross income', value: '$160,000 / year' });
    expect(r.client).toContainEqual({ label: 'Loan term', value: '30 years' });
  });

  it('dates the report in Sydney time, whatever time zone the server runs in', () => {
    expect(report().generatedAt).toBe('22 Dec 2026, 2:30 pm AEDT');
  });

  it('says "Unsaved calculation" when there is no scenario name', () => {
    expect(report().subtitle).toBe('Unsaved calculation');
    expect(report(CASE_2, '   ').subtitle).toBe('Unsaved calculation');
  });

  it('explains when no lender can lend', () => {
    const broke = ClientInputSchema.parse({
      ...CASE_2,
      netMonthlyIncome: 0,
      rentalMonthlyIncome: 0,
    });
    expect(report(broke).summary).toEqual({
      heading: 'No lender can offer a loan',
      text: 'Every lender finds no monthly surplus after expenses and existing debts.',
    });
    expect(row(report(broke), 'Limit applied').values).toEqual([
      'No surplus',
      'No surplus',
      'No surplus',
    ]);
  });

  it('uses only characters the built-in PDF fonts can draw (Latin-1)', () => {
    const bad = allText(report(CASE_2, 'Nguyen family')).filter((s) =>
      /[^\x20-\x7E\xA1-\xFF]/.test(s),
    );
    expect(bad).toEqual([]);
  });
});
