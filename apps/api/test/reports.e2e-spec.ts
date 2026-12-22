import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { createTestApp } from './test-app.js';

/** Reference case 2 from the brief. */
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

/** Supertest buffers binary bodies only when asked to. */
function binary(res: request.Response, done: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => done(null, Buffer.concat(chunks)));
}

describe('Reports (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the comparison as a downloadable PDF', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reports/borrowing-power')
      .send({ input: CASE_2, name: 'Nguyen family' })
      .buffer(true)
      .parse(binary)
      .expect(200);

    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="borrowing-power-nguyen-family-\d{4}-\d{2}-\d{2}\.pdf"$/,
    );
    const pdf = res.body as Buffer;
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(Number(res.headers['content-length'])).toBe(pdf.length);
  });

  it('lets the web app (another origin) read the suggested file name', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reports/borrowing-power')
      .set('Origin', 'http://localhost:3000')
      .send({ input: CASE_2 })
      .buffer(true)
      .parse(binary)
      .expect(200);
    expect(res.headers['access-control-expose-headers']).toBe('Content-Disposition');
  });

  it('works without a scenario name', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reports/borrowing-power')
      .send({ input: CASE_2 })
      .buffer(true)
      .parse(binary)
      .expect(200);
    expect(res.headers['content-disposition']).toMatch(/filename="borrowing-power-\d{4}-/);
  });

  it('rejects invalid input with the same field errors as /api/calculate', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/reports/borrowing-power')
      .send({ input: { ...CASE_2, dependants: -1 } })
      .expect(400);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.errors).toEqual([
      { path: 'input.dependants', message: "Dependants can't be negative" },
    ]);
  });

  it('accepts and ignores extra fields such as results (the server always recalculates)', async () => {
    await request(app.getHttpServer())
      .post('/api/reports/borrowing-power')
      .send({ input: CASE_2, comparison: { results: [], bestLenderIds: ['fake'] } })
      .buffer(true)
      .parse(binary)
      .expect(200);
  });
});
