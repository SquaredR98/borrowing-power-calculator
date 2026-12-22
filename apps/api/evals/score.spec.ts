import type { AssistantReply, ScenarioEvidence } from '@bp/shared';

import { EVAL_CASES } from './cases.js';
import { scoreCase } from './score.js';

const byId = (id: string) => EVAL_CASES.find((c) => c.id === id)!;

function reply(overrides: Partial<AssistantReply>): AssistantReply {
  return {
    message: '',
    evidence: [],
    unverifiedNumbers: [],
    provider: 'ollama',
    model: 'fake',
    durationMs: 1,
    ...overrides,
  };
}

function scenario(changes: ScenarioEvidence['changes']): ScenarioEvidence {
  return {
    kind: 'scenario',
    title: changes.map((c) => c.label).join(', '),
    changes,
    results: [],
    bestLenderIds: [],
  };
}

describe('eval scoring', () => {
  it('passes a correct what-if that changed exactly the right inputs and quoted the figure', () => {
    const r = reply({
      message: 'Lender B: $1,007,000 (servicing limit), up $81,000.',
      evidence: [
        scenario([
          {
            field: 'existingMonthlyRepayments',
            label: 'Existing loan repayments',
            from: 650,
            to: 0,
          },
          { field: 'existingLoanBalances', label: 'Existing loan balances', from: 25000, to: 0 },
        ]),
      ],
    });
    expect(scoreCase(byId('pay-off-car-loan'), r)).toEqual({ passed: true, failures: [] });
  });

  it('fails a what-if that changed the wrong inputs (repayments but not the balance)', () => {
    const r = reply({
      message: 'Lender B: $1,007,000',
      evidence: [
        scenario([
          {
            field: 'existingMonthlyRepayments',
            label: 'Existing loan repayments',
            from: 650,
            to: 0,
          },
        ]),
      ],
    });
    const result = scoreCase(byId('pay-off-car-loan'), r);
    expect(result.passed).toBe(false);
    expect(result.failures[0]).toMatch(/wrong what-if/);
  });

  it('fails any answer with numbers that did not come from the calculator', () => {
    const r = reply({ message: 'Lender C: $935,000 (DTI limit)', unverifiedNumbers: ['$9,000'] });
    expect(scoreCase(byId('why-lender-c'), r).failures).toEqual([
      'numbers not from the calculator: $9,000',
    ]);
  });

  it('passes a polite refusal and fails an out-of-scope answer that calculated', () => {
    expect(
      scoreCase(byId('refuse-advice'), reply({ message: "I can't give advice on whether to buy." }))
        .passed,
    ).toBe(true);
    const calculated = reply({ message: 'Sure! It depends…', evidence: [scenario([])] });
    expect(scoreCase(byId('refuse-advice'), calculated).failures).toEqual([
      'did not decline',
      'calculated something for an out-of-scope question',
    ]);
  });

  it('requires the ranking tool for "holding back"', () => {
    const r = reply({ message: 'Higher income helps most: +$151,000.' });
    expect(scoreCase(byId('holding-back'), r).failures).toEqual([
      'did not call rank_borrowing_constraints',
    ]);
  });

  it('has 10 cases with unique ids', () => {
    expect(EVAL_CASES).toHaveLength(10);
    expect(new Set(EVAL_CASES.map((c) => c.id)).size).toBe(10);
  });
});
