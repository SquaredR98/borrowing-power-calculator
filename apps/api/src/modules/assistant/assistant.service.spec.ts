import type { ClientInput } from '@bp/shared';

import { REFERENCE_LENDERS } from '../../data/seed/reference-lenders.js';
import { compareLenders } from '../../lib/calculator/borrowing-power.js';
import { LlmError } from '../../lib/llm/llm-error.js';
import type { LlmTurn } from '../../lib/llm/llm.types.js';
import type { CalculatorService } from '../calculator/calculator.service.js';
import { AssistantService } from './assistant.service.js';
import type { LlmProviderFactory } from './llm-provider.factory.js';
import { FakeProvider } from './testing/fake-provider.js';
import { TOOL_NAMES } from './tools/scenario-tools.js';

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

function setup(script: (LlmTurn | Error)[]) {
  const provider = new FakeProvider(script);
  const calculator = {
    calculate: async (input: ClientInput) => compareLenders(input, REFERENCE_LENDERS),
  };
  const factory = { forRequest: () => provider } as unknown as LlmProviderFactory;
  const service = new AssistantService(calculator as CalculatorService, factory);
  const ask = (question: string) =>
    service.chat({ input: CASE_2, messages: [{ role: 'user', content: question }] });
  return { provider, ask };
}

const answer = (text: string): LlmTurn => ({ text, toolCalls: [] });
const toolCall = (name: string, args: unknown = {}): LlmTurn => ({
  text: '',
  toolCalls: [{ id: 'call-1', name, arguments: args }],
});

describe('AssistantService', () => {
  it('runs the calculator for a what-if and returns the evidence with the answer', async () => {
    const { provider, ask } = setup([
      toolCall(TOOL_NAMES.calculate, { creditCardLimits: 5000 }),
      answer('Lender B rises by +$47,000 to $973,000 (servicing limit).'),
    ]);
    const reply = await ask('What if the card limit dropped to $5,000?');

    expect(reply.message).toContain('$973,000');
    expect(reply.unverifiedNumbers).toEqual([]);
    expect(reply.evidence).toHaveLength(1);
    expect(reply.evidence[0]).toMatchObject({
      kind: 'scenario',
      title: 'Credit card limits $15,000 → $5,000',
    });

    // The second model call saw the tool's result.
    const second = provider.requests[1].messages;
    expect(second[second.length - 1]).toMatchObject({ role: 'tool', name: TOOL_NAMES.calculate });
  });

  it('gives the model the scenario and its results in the system prompt', async () => {
    const { provider, ask } = setup([answer('Lender C: $935,000 (DTI limit).')]);
    await ask('Why is Lender C capped?');
    expect(provider.requests[0].system).toContain('Lender C:');
    expect(provider.requests[0].system).toContain('maximum borrowing $935,000 (DTI limit)');
  });

  it('flags numbers that did not come from the calculator', async () => {
    const { ask } = setup([answer('Lender C lends $9,000 more than Lender B.')]);
    const reply = await ask('How much more does C lend than B?');
    expect(reply.unverifiedNumbers).toEqual(['$9,000']);
  });

  it('sends tool errors back to the model so it can correct itself', async () => {
    const { provider, ask } = setup([
      toolCall(TOOL_NAMES.calculate, { dependants: -1 }),
      toolCall(TOOL_NAMES.calculate, { dependants: 1 }),
      answer('With 1 dependant, see the figures below.'),
    ]);
    const reply = await ask('What if they had one fewer dependant?');
    expect(provider.requests[1].messages.at(-1)).toMatchObject({ role: 'tool', isError: true });
    expect(reply.evidence).toHaveLength(1); // only the valid calculation
  });

  it('stops after the step limit instead of looping forever', async () => {
    const loop = Array.from({ length: 10 }, () => toolCall(TOOL_NAMES.calculate));
    const { ask } = setup(loop);
    await expect(ask('Keep going')).rejects.toMatchObject({ code: 'failed' });
  });

  it('passes provider failures through as typed errors (e.g. timeout)', async () => {
    const { ask } = setup([new LlmError('timeout', 'The assistant took too long to answer.')]);
    await expect(ask('Anything')).rejects.toMatchObject({ code: 'timeout' });
  });

  it('replaces an empty answer with a helpful message', async () => {
    const { ask } = setup([answer('   ')]);
    expect((await ask('Hmm')).message).toMatch(/rephrase/);
  });
});
