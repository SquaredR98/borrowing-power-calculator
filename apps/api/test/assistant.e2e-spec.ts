import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { ANTHROPIC_KEY_HEADER, type AssistantReply } from '@bp/shared';

import { LlmError } from '../src/lib/llm/llm-error.js';
import type { LlmProvider } from '../src/lib/llm/llm.types.js';
import { LlmProviderFactory } from '../src/modules/assistant/llm-provider.factory.js';
import { FakeProvider } from '../src/modules/assistant/testing/fake-provider.js';
import { TOOL_NAMES } from '../src/modules/assistant/tools/scenario-tools.js';
import { createTestApp } from './test-app.js';

const CASE_2 = {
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

/** Each test sets what the next request's model will do (or the error it throws). */
let nextProvider: () => LlmProvider;
const keysSeen: (string | undefined)[] = [];
const fakeFactory = {
  forRequest: (key: string | undefined) => {
    keysSeen.push(key);
    return nextProvider();
  },
  status: async () => ({
    ollama: { available: false, model: 'fake' },
    anthropic: { model: 'claude-test' },
  }),
  checkKey: async (key: string) => key === 'sk-ant-good',
};

describe('Assistant (e2e, scripted model)', () => {
  let app: INestApplication<App>;
  const ask = (question: string) =>
    request(app.getHttpServer())
      .post('/api/assistant/chat')
      .send({ input: CASE_2, messages: [{ role: 'user', content: question }] });

  beforeAll(async () => {
    app = await createTestApp((b) => b.overrideProvider(LlmProviderFactory).useValue(fakeFactory));
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers a what-if with numbers from the calculator, using the database lenders', async () => {
    nextProvider = () =>
      new FakeProvider([
        {
          text: '',
          toolCalls: [
            { id: 'c1', name: TOOL_NAMES.calculate, arguments: { creditCardLimits: 5000 } },
          ],
        },
        { text: 'Lender B: $973,000 (servicing limit), up +$47,000.', toolCalls: [] },
      ]);
    const res = await ask('What if the credit card limit dropped to $5,000?').expect(200);
    const reply = res.body as AssistantReply;
    expect(reply.unverifiedNumbers).toEqual([]);
    expect(reply.evidence[0]).toMatchObject({
      kind: 'scenario',
      title: 'Credit card limits $15,000 → $5,000',
    });
  });

  it('passes the broker key to the provider and never echoes it back', async () => {
    nextProvider = () =>
      new FakeProvider([{ text: 'Lender C: $935,000 (DTI limit).', toolCalls: [] }]);
    const res = await ask('Why C?').set(ANTHROPIC_KEY_HEADER, '  sk-ant-secret  ').expect(200);
    expect(keysSeen.at(-1)).toBe('sk-ant-secret');
    expect(JSON.stringify(res.body)).not.toContain('sk-ant-secret');
  });

  it.each([
    ['no_provider', 503],
    ['unavailable', 503],
    ['timeout', 504],
    ['invalid_key', 401],
    ['rate_limited', 429],
    ['failed', 502],
  ] as const)('maps a %s failure to HTTP %d with a readable message', async (code, status) => {
    nextProvider = () => {
      throw new LlmError(code, `Readable message for ${code}`);
    };
    const res = await ask('Anything').expect(status);
    expect(res.body).toEqual({ statusCode: status, code, message: `Readable message for ${code}` });
  });

  it('the rest of the API keeps working when the assistant fails', async () => {
    nextProvider = () => {
      throw new LlmError('unavailable', 'down');
    };
    await ask('Anything').expect(503);
    await request(app.getHttpServer()).post('/api/calculate').send(CASE_2).expect(200);
  });

  it('validates the conversation', async () => {
    const send = (messages: unknown) =>
      request(app.getHttpServer()).post('/api/assistant/chat').send({ input: CASE_2, messages });
    await send([]).expect(400);
    await send([{ role: 'assistant', content: 'Hi' }]).expect(400); // must end with a question
    await send([{ role: 'user', content: 'x'.repeat(2001) }]).expect(400);
  });

  it('reports status and checks keys', async () => {
    await request(app.getHttpServer())
      .get('/api/assistant/status')
      .expect(200)
      .expect({
        ollama: { available: false, model: 'fake' },
        anthropic: { model: 'claude-test' },
      });
    await request(app.getHttpServer())
      .post('/api/assistant/check-key')
      .set(ANTHROPIC_KEY_HEADER, 'sk-ant-good')
      .expect(200)
      .expect({ valid: true });
    await request(app.getHttpServer())
      .post('/api/assistant/check-key')
      .set(ANTHROPIC_KEY_HEADER, 'nope')
      .expect(200)
      .expect({ valid: false });
    await request(app.getHttpServer()).post('/api/assistant/check-key').expect(400);
  });
});
