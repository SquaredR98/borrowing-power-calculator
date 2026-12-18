import type { ClientInput } from '@bp/shared';

import { REFERENCE_LENDERS } from '../../../data/seed/reference-lenders.js';
import { compareLenders } from '../../../lib/calculator/borrowing-power.js';
import { ScenarioTools, TOOL_NAMES, type Calculator } from './scenario-tools.js';

/** Reference case 2 from the brief. */
const CASE_2: ClientInput = {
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

const calculator: Calculator = {
  calculate: async (input) => compareLenders(input, REFERENCE_LENDERS),
};
const tools = () =>
  new ScenarioTools(calculator, CASE_2, compareLenders(CASE_2, REFERENCE_LENDERS));
const call = (name: string, args: unknown = {}) => ({ id: '1', name, arguments: args });

describe('calculate_borrowing_power tool', () => {
  it('with no changes returns the current scenario (reference case 2)', async () => {
    const out = await tools().run(call(TOOL_NAMES.calculate));
    expect(out.isError).toBe(false);
    expect(out.evidence).toMatchObject({
      kind: 'scenario',
      title: 'Current scenario',
      changes: [],
    });
    const model = JSON.parse(out.content);
    expect(model.results[2]).toMatchObject({
      lender: 'Lender C',
      maxBorrowing: '$935,000',
      limitApplied: 'DTI limit',
      changeVsCurrent: '+$0',
    });
  });

  it('applies only the changed inputs and reports the change per lender (computed by the server)', async () => {
    const out = await tools().run(call(TOOL_NAMES.calculate, { creditCardLimits: 5000 }));
    if (out.evidence?.kind !== 'scenario') throw new Error('expected scenario evidence');
    expect(out.evidence.title).toBe('Credit card limits $15,000 → $5,000');
    const b = out.evidence.results.find((r) => r.lenderId === 'lender-b')!;
    // B was servicing-limited at $926,000; lower card limits free up surplus.
    expect(b.maxBorrowing).toBe(973_000);
    expect(b.change).toBe(47_000);
    expect(JSON.parse(out.content).results[1].changeVsCurrent).toBe('+$47,000');
  });

  it('paying off the car loan: DTI-capped lenders rise too', async () => {
    const out = await tools().run(
      call(TOOL_NAMES.calculate, { existingMonthlyRepayments: 0, existingLoanBalances: 0 }),
    );
    if (out.evidence?.kind !== 'scenario') throw new Error('expected scenario evidence');
    expect(out.evidence.results.find((r) => r.lenderId === 'lender-a')).toMatchObject({
      maxBorrowing: 960_000,
      change: 25_000,
    });
  });

  it('returns a tool error (not a calculation) for invalid inputs, so the model can retry', async () => {
    const out = await tools().run(call(TOOL_NAMES.calculate, { creditCardLimits: -5 }));
    expect(out.isError).toBe(true);
    expect(out.evidence).toBeUndefined();
    expect(out.content).toContain('creditCardLimits');
  });

  it('ignores unknown fields the model invents', async () => {
    const out = await tools().run(
      call(TOOL_NAMES.calculate, { favouriteColour: 'blue', creditCardLimits: 5000 }),
    );
    expect(out.isError).toBe(false);
  });

  it('rejects unknown tools', async () => {
    expect((await tools().run(call('do_maths'))).isError).toBe(true);
  });
});

describe('rank_borrowing_constraints tool', () => {
  it('ranks changes by how much they raise the best offer', async () => {
    const out = await tools().run(call(TOOL_NAMES.constraints));
    if (out.evidence?.kind !== 'constraints') throw new Error('expected constraints evidence');
    expect(out.evidence.currentBest).toBe(935_000);
    const gains = out.evidence.levers.map((l) => l.change);
    expect(gains).toEqual([...gains].sort((a, b) => b - a)); // biggest first
    // Case 2 is DTI-capped at the top, so higher income helps most.
    expect(out.evidence.levers[0].label).toBe('10% higher income');
    // Living expenses are below every lender's minimum here, so lowering them changes nothing.
    expect(out.evidence.levers.find((l) => l.label.includes('living expenses'))?.change).toBe(0);
  });
});
