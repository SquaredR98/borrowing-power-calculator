import { compareLenders } from '../../lib/calculator/borrowing-power.js';
import type { Scenario as ScenarioRow } from '../generated/prisma/client.js';
import { REFERENCE_LENDERS } from '../seed/reference-lenders.js';
import { toScenario, toScenarioSummary } from './scenario.mapper.js';

const input = {
  applicantType: 'couple' as const,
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

function row(overrides: Partial<ScenarioRow> = {}): ScenarioRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Case 2',
    input,
    comparison: compareLenders(input, REFERENCE_LENDERS) as unknown as ScenarioRow['comparison'],
    createdAt: new Date('2026-12-18T00:00:00Z'),
    updatedAt: new Date('2026-12-18T01:00:00Z'),
    ...overrides,
  };
}

describe('scenario mapper', () => {
  it('summarises a tie as both lenders', () => {
    expect(toScenarioSummary(row())).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Case 2',
      updatedAt: '2026-12-18T01:00:00.000Z',
      bestAmount: 935_000,
      bestLenderNames: ['Lender A', 'Lender C'],
    });
  });

  it('fills defaults for older stored inputs (no loan term saved)', () => {
    const { loanTermYears: _omit, ...older } = input;
    expect(toScenario(row({ input: older })).input.loanTermYears).toBe(30);
  });

  it('refuses stored input that no longer matches the schema', () => {
    expect(() => toScenario(row({ input: { ...input, dependants: -1 } }))).toThrow();
  });
});
