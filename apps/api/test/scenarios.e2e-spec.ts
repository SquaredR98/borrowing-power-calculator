import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import type { Scenario, ScenarioSummary } from '@bp/shared';

import { createTestApp } from './test-app.js';

/** Reference case 1 from the brief. */
const CASE_1 = {
  applicantType: 'single',
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130_000,
  rentalMonthlyIncome: 0,
  declaredMonthlyExpenses: 2200,
  existingMonthlyRepayments: 0,
  existingLoanBalances: 0,
  creditCardLimits: 10_000,
  loanTermYears: 30,
};

describe('Scenarios (e2e)', () => {
  let app: INestApplication<App>;
  const created: string[] = [];
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    // Leave the dev database as we found it.
    for (const id of created) await http().delete(`/api/scenarios/${id}`);
    await app.close();
  });

  async function createScenario(name: string, input: object = CASE_1): Promise<Scenario> {
    const res = await http().post('/api/scenarios').send({ name, input }).expect(201);
    created.push(res.body.id);
    return res.body as Scenario;
  }

  it('saves a scenario and calculates its results on the server', async () => {
    const s = await createScenario('  Smith family  ');
    expect(s.name).toBe('Smith family'); // trimmed
    expect(s.comparison.results.map((r) => r.maxBorrowing)).toEqual([579_000, 554_000, 607_000]);
    expect(s.comparison.bestLenderIds).toEqual(['lender-c']);
  });

  it('ignores any results the client tries to send', async () => {
    const res = await http()
      .post('/api/scenarios')
      .send({ name: 'Tamper', input: CASE_1, comparison: { results: [], bestLenderIds: ['fake'] } })
      .expect(201);
    created.push(res.body.id);
    expect(res.body.comparison.bestLenderIds).toEqual(['lender-c']);
  });

  it('lists scenarios newest first with the best offer', async () => {
    const older = await createScenario('Older');
    const newer = await createScenario('Newer');
    const res = await http().get('/api/scenarios').expect(200);
    const list = res.body as ScenarioSummary[];
    const ids = list.map((s) => s.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
    expect(list.find((s) => s.id === newer.id)).toMatchObject({
      name: 'Newer',
      bestAmount: 607_000,
      bestLenderNames: ['Lender C'],
    });
  });

  it('reopens a scenario by id', async () => {
    const s = await createScenario('Reopen me');
    const res = await http().get(`/api/scenarios/${s.id}`).expect(200);
    expect(res.body.input).toEqual(CASE_1);
    expect(res.body.comparison.results).toHaveLength(3);
  });

  it('edits a scenario and recalculates', async () => {
    const s = await createScenario('Before edit');
    // Lower the card limit: every lender's servicing limit should rise.
    const res = await http()
      .put(`/api/scenarios/${s.id}`)
      .send({ name: 'After edit', input: { ...CASE_1, creditCardLimits: 0 } })
      .expect(200);
    const updated = res.body as Scenario;
    expect(updated.name).toBe('After edit');
    updated.comparison.results.forEach((r, i) => {
      expect(r.maxBorrowing).toBeGreaterThan(s.comparison.results[i].maxBorrowing);
    });
    expect(new Date(updated.updatedAt).getTime()).toBeGreaterThan(new Date(s.updatedAt).getTime());
  });

  it('deletes a scenario', async () => {
    const s = await createScenario('Delete me');
    await http().delete(`/api/scenarios/${s.id}`).expect(204);
    await http().get(`/api/scenarios/${s.id}`).expect(404);
  });

  it('returns 404 for an unknown id and 400 for a malformed one', async () => {
    const missing = '00000000-0000-4000-8000-000000000000';
    await http().get(`/api/scenarios/${missing}`).expect(404);
    await http().put(`/api/scenarios/${missing}`).send({ name: 'x', input: CASE_1 }).expect(404);
    await http().delete(`/api/scenarios/${missing}`).expect(404);
    await http().get('/api/scenarios/not-a-uuid').expect(400);
  });

  it('rejects a blank name and invalid inputs with field paths', async () => {
    const res = await http()
      .post('/api/scenarios')
      .send({ name: '   ', input: { ...CASE_1, dependants: -1 } })
      .expect(400);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        { path: 'name', message: 'Give the scenario a name' },
        { path: 'input.dependants', message: "Dependants can't be negative" },
      ]),
    );
  });
});
