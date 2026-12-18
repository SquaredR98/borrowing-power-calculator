import { ClientInputSchema, type ClientInput, type LenderRules } from '@bp/shared';

import { REFERENCE_LENDERS } from '../../data/seed/reference-lenders.js';
import { calculateForLender, compareLenders, monthlySurplus } from './borrowing-power.js';

const [LENDER_A, LENDER_B, LENDER_C] = REFERENCE_LENDERS;
const byId = (id: string) => REFERENCE_LENDERS.find((l) => l.id === id)!;

/** Builds a valid input through the real schema, so defaults apply as in the app. */
function client(overrides: Partial<ClientInput>): ClientInput {
  return ClientInputSchema.parse({
    applicantType: 'single',
    dependants: 0,
    netMonthlyIncome: 0,
    grossAnnualIncome: 0,
    rentalMonthlyIncome: 0,
    declaredMonthlyExpenses: 0,
    existingMonthlyRepayments: 0,
    existingLoanBalances: 0,
    creditCardLimits: 0,
    loanTermYears: 30,
    ...overrides,
  });
}

// ─── Reference cases from the brief. These must match exactly. ───────────────

const CASE_1 = client({
  applicantType: 'single',
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130_000,
  declaredMonthlyExpenses: 2200,
  creditCardLimits: 10_000,
});

const CASE_2 = client({
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12_800,
  grossAnnualIncome: 160_000,
  rentalMonthlyIncome: 2400,
  declaredMonthlyExpenses: 4500,
  existingMonthlyRepayments: 650,
  existingLoanBalances: 25_000,
  creditCardLimits: 15_000,
});

const CASE_3 = client({
  applicantType: 'single',
  dependants: 1,
  netMonthlyIncome: 4000,
  grossAnnualIncome: 65_000,
  declaredMonthlyExpenses: 3000,
  existingMonthlyRepayments: 600,
  existingLoanBalances: 20_000,
  creditCardLimits: 5000,
});

describe('reference cases from the brief', () => {
  it.each([
    // case, input, lender, maxBorrowing, limitApplied, negativeSurplus, monthlyRepayment
    ['1', CASE_1, 'lender-a', 579_000, 'servicing', false, 3504.97],
    ['1', CASE_1, 'lender-b', 554_000, 'servicing', false, 3282.43],
    ['1', CASE_1, 'lender-c', 607_000, 'servicing', false, 3753.21],
    ['2', CASE_2, 'lender-a', 935_000, 'dti', false, 5660.01],
    ['2', CASE_2, 'lender-b', 926_000, 'servicing', false, 5486.52],
    ['2', CASE_2, 'lender-c', 935_000, 'dti', false, 5781.3],
    ['3', CASE_3, 'lender-a', 0, 'servicing', true, 0],
    ['3', CASE_3, 'lender-b', 0, 'servicing', true, 0],
    ['3', CASE_3, 'lender-c', 6_000, 'servicing', false, 37.1],
  ] as const)(
    'case %s, %s: $%d (%s)',
    (_case, input, lenderId, maxBorrowing, limitApplied, negativeSurplus, repayment) => {
      const result = calculateForLender(input, byId(lenderId));
      expect(result.maxBorrowing).toBe(maxBorrowing);
      expect(result.limitApplied).toBe(limitApplied);
      expect(result.negativeSurplus).toBe(negativeSurplus);
      expect(result.monthlyRepayment).toBe(repayment);
    },
  );

  it('case 2 marks both tied lenders (A and C) as best', () => {
    expect(compareLenders(CASE_2, REFERENCE_LENDERS).bestLenderIds).toEqual([
      'lender-a',
      'lender-c',
    ]);
  });

  it('case 1 breakdown: lender minimum replaces lower declared expenses', () => {
    const r = calculateForLender(CASE_1, LENDER_A);
    expect(r.minimumLivingExpenses).toBe(2500);
    expect(r.livingExpensesUsed).toBe(2500);
    expect(r.usedLenderMinimum).toBe(true);
    expect(r.creditCardCommitment).toBe(300);
    expect(r.monthlySurplus).toBe(4700); // 7500 − 2500 − 0 − 300
    expect(r.assessmentRatePct).toBeCloseTo(9.09, 10);
    expect(r.dtiLimit).toBe(780_000);
  });
});

// ─── Edge cases beyond the brief ───────────────────────────────────────────────

describe('edge cases', () => {
  it('uses declared expenses when they are above the lender minimum', () => {
    const r = calculateForLender(
      client({ declaredMonthlyExpenses: 6000, netMonthlyIncome: 9000 }),
      LENDER_A,
    );
    expect(r.livingExpensesUsed).toBe(6000);
    expect(r.usedLenderMinimum).toBe(false);
  });

  it('exactly zero surplus lends nothing', () => {
    // 2500 income − 2500 lender A single minimum = 0
    const input = client({ netMonthlyIncome: 2500, grossAnnualIncome: 50_000 });
    expect(monthlySurplus(input, LENDER_A)).toBe(0);
    const r = calculateForLender(input, LENDER_A);
    expect(r.maxBorrowing).toBe(0);
    expect(r.negativeSurplus).toBe(true);
    expect(r.monthlyRepayment).toBe(0);
  });

  it('negative DTI limit (balances above the cap) lends nothing and reports DTI', () => {
    const r = calculateForLender(
      client({
        netMonthlyIncome: 20_000,
        grossAnnualIncome: 50_000,
        existingLoanBalances: 400_000,
      }),
      LENDER_A,
    );
    expect(r.dtiLimit).toBe(-100_000);
    expect(r.maxBorrowing).toBe(0);
    expect(r.limitApplied).toBe('dti');
  });

  it('zero gross income gives a $0 DTI limit even with a big surplus', () => {
    const r = calculateForLender(client({ netMonthlyIncome: 20_000 }), LENDER_A);
    expect(r.maxBorrowing).toBe(0);
    expect(r.limitApplied).toBe('dti');
  });

  it('all-zero input returns $0 for every lender and no best lender', () => {
    const comparison = compareLenders(client({}), REFERENCE_LENDERS);
    expect(comparison.results.every((r) => r.maxBorrowing === 0)).toBe(true);
    expect(comparison.bestLenderIds).toEqual([]);
  });

  it('always rounds down to the nearest $1,000, never up', () => {
    const r = calculateForLender(CASE_1, LENDER_A);
    expect(r.servicingLimit).toBeGreaterThan(579_000);
    expect(r.servicingLimit).toBeLessThan(580_000);
    expect(r.maxBorrowing % 1000).toBe(0);
  });

  it('a shorter loan term lowers the servicing limit', () => {
    const thirty = calculateForLender(CASE_1, LENDER_C).maxBorrowing;
    const twenty = calculateForLender({ ...CASE_1, loanTermYears: 20 }, LENDER_C).maxBorrowing;
    expect(twenty).toBeLessThan(thirty);
  });

  it('handles a 0% rate lender without dividing by zero', () => {
    const zeroRate: LenderRules = {
      ...LENDER_A,
      id: 'zero',
      interestRatePct: 0,
      assessmentBufferPct: 0,
    };
    const r = calculateForLender(
      client({ netMonthlyIncome: 3500, grossAnnualIncome: 1_000_000 }),
      zeroRate,
    );
    // surplus 1000 × 360 months = 360,000
    expect(r.servicingLimit).toBe(360_000);
    expect(r.maxBorrowing).toBe(360_000);
    expect(r.monthlyRepayment).toBe(1000);
  });

  it('rental income is shaded by each lender’s share', () => {
    const input = client({ rentalMonthlyIncome: 1000 });
    expect(calculateForLender(input, LENDER_A).rentalIncomeCounted).toBe(800);
    expect(calculateForLender(input, LENDER_B).rentalIncomeCounted).toBe(750);
    expect(calculateForLender(input, LENDER_C).rentalIncomeCounted).toBe(850);
  });

  it('a new lender works with no code change (rules are data)', () => {
    const lenderD: LenderRules = {
      ...LENDER_B,
      id: 'lender-d',
      name: 'Lender D',
      maxDebtToIncome: 8,
    };
    const comparison = compareLenders(CASE_2, [...REFERENCE_LENDERS, lenderD]);
    expect(comparison.results).toHaveLength(4);
    expect(comparison.results[3].lenderName).toBe('Lender D');
  });
});

// ─── Input validation (the shared schema the API and form both use) ─────────────

describe('input validation', () => {
  const valid = { ...CASE_1 };

  it('defaults the loan term to 30 years', () => {
    const { loanTermYears: _omit, ...withoutTerm } = valid;
    expect(ClientInputSchema.parse(withoutTerm).loanTermYears).toBe(30);
  });

  it.each([
    ['negative income', { netMonthlyIncome: -1 }, "can't be negative"],
    ['missing income', { netMonthlyIncome: undefined }, 'Net monthly income is required'],
    ['fractional dependants', { dependants: 1.5 }, 'whole number'],
    ['zero-year term', { loanTermYears: 0 }, 'at least 1 year'],
    ['41-year term', { loanTermYears: 41 }, '40 years or fewer'],
    ['NaN', { grossAnnualIncome: Number.NaN }, 'must be a number'],
    ['Infinity', { creditCardLimits: Number.POSITIVE_INFINITY }, 'must be a number'],
    ['huge amount', { existingLoanBalances: 1e12 }, 'too large'],
    ['unknown applicant type', { applicantType: 'trio' }, 'single or couple'],
  ])('rejects %s', (_label, override, message) => {
    const result = ClientInputSchema.safeParse({ ...valid, ...override });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toContain(message);
  });
});
