import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import type { BorrowingComparison, ValidationErrorResponse } from '@bp/shared';

import { createTestApp } from './test-app.js';

/** Reference case 2 from the brief, as the web form would send it. */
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

describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect(({ body }) => {
        expect(body.status).toBe('ok');
        expect(typeof body.version).toBe('string');
      });
  });

  it('GET /api/lenders returns the seeded lenders in order', async () => {
    const res = await request(app.getHttpServer()).get('/api/lenders').expect(200);
    expect(res.body.map((l: { name: string }) => l.name)).toEqual([
      'Lender A',
      'Lender B',
      'Lender C',
    ]);
    expect(res.body[0].interestRatePct).toBe(6.09);
  });

  it('POST /api/calculate matches reference case 2 using lenders from the database', async () => {
    const res = await request(app.getHttpServer()).post('/api/calculate').send(CASE_2).expect(200);
    const body = res.body as BorrowingComparison;
    expect(
      body.results.map((r) => [r.lenderName, r.maxBorrowing, r.limitApplied, r.monthlyRepayment]),
    ).toEqual([
      ['Lender A', 935_000, 'dti', 5660.01],
      ['Lender B', 926_000, 'servicing', 5486.52],
      ['Lender C', 935_000, 'dti', 5781.3],
    ]);
    expect(body.bestLenderIds).toEqual(['lender-a', 'lender-c']);
  });

  it('POST /api/calculate defaults the loan term to 30 years', async () => {
    const { loanTermYears: _omit, ...withoutTerm } = CASE_2;
    const res = await request(app.getHttpServer())
      .post('/api/calculate')
      .send(withoutTerm)
      .expect(200);
    expect(res.body.results[0].maxBorrowing).toBe(935_000);
  });

  it('POST /api/calculate rejects bad input with field-level errors', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/calculate')
      .send({ ...CASE_2, netMonthlyIncome: -5, dependants: 'two' })
      .expect(400);
    const body = res.body as ValidationErrorResponse;
    expect(body.message).toBe('Validation failed');
    expect(body.errors).toEqual(
      expect.arrayContaining([
        { path: 'netMonthlyIncome', message: "Net monthly income can't be negative" },
        { path: 'dependants', message: 'Dependants must be a number' },
      ]),
    );
  });

  it('POST /api/calculate rejects an empty body', async () => {
    const res = await request(app.getHttpServer()).post('/api/calculate').send({}).expect(400);
    expect(res.body.errors.length).toBeGreaterThan(5);
  });
});
