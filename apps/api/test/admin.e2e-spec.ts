import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { ADMIN_TOKEN_HEADER, type AdminLender, type BorrowingComparison } from '@bp/shared';

import { env } from '../src/config/env.js';
import { PrismaService } from '../src/data/prisma/prisma.service.js';
import { REFERENCE_LENDERS } from '../src/data/seed/reference-lenders.js';
import { createTestApp } from './test-app.js';

const TOKEN = 'e2e-admin-token-0123456789';
/** Every lender this file creates has an id starting with this, so clean-up touches nothing else. */
const PREFIX = 'e2e-';

/** Lender A's rules from the brief (copied from the seed, so they can't drift), under a test id and name. */
const LENDER = {
  ...REFERENCE_LENDERS[0],
  id: `${PREFIX}lender-d`,
  name: 'E2E Lender D',
  isActive: false,
  sortOrder: 99,
};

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

describe('Admin lenders (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const original = env.ADMIN_TOKEN;
  const http = () => request(app.getHttpServer());
  const { id: _id, ...rules } = LENDER;

  /** Deletes ONLY lenders this file created (id starts with "e2e-"). */
  const cleanUp = () => prisma.lender.deleteMany({ where: { id: { startsWith: PREFIX } } });

  beforeAll(async () => {
    env.ADMIN_TOKEN = TOKEN;
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await cleanUp(); // in case an earlier run stopped half-way
  });

  afterEach(() => {
    env.ADMIN_TOKEN = TOKEN;
  });

  afterAll(async () => {
    await cleanUp();
    env.ADMIN_TOKEN = original;
    await app.close();
  });

  describe('the token', () => {
    it('rejects a change without a token (401)', async () => {
      await http().post('/api/admin/lenders').send(LENDER).expect(401);
    });

    it('rejects a wrong token (401) and never echoes it', async () => {
      const res = await http()
        .post('/api/admin/lenders')
        .set(ADMIN_TOKEN_HEADER, 'wrong-token-wrong-token')
        .send(LENDER)
        .expect(401);
      expect(JSON.stringify(res.body)).not.toContain('wrong-token');
    });

    it('refuses every change (403) when the server has no ADMIN_TOKEN', async () => {
      env.ADMIN_TOKEN = undefined;
      await http().post('/api/admin/check').set(ADMIN_TOKEN_HEADER, TOKEN).expect(403);
    });

    it('confirms a correct token (204)', async () => {
      await http().post('/api/admin/check').set(ADMIN_TOKEN_HEADER, TOKEN).expect(204);
    });

    it('lets anyone read the list, including without a token', async () => {
      const res = await http().get('/api/admin/lenders').expect(200);
      expect(res.body.map((l: AdminLender) => l.id)).toEqual(
        expect.arrayContaining(['lender-a', 'lender-b', 'lender-c']),
      );
    });
  });

  describe('validation', () => {
    const post = (body: object) =>
      http().post('/api/admin/lenders').set(ADMIN_TOKEN_HEADER, TOKEN).send(body);

    it('reports each invalid field by path (400)', async () => {
      const res = await post({ ...LENDER, id: 'Lender D!', interestRatePct: -1 }).expect(400);
      const paths = res.body.errors.map((e: { path: string }) => e.path);
      expect(paths).toEqual(expect.arrayContaining(['id', 'interestRatePct']));
    });

    it('rejects a third decimal place instead of letting the database round it', async () => {
      const res = await post({ ...LENDER, interestRatePct: 6.095 }).expect(400);
      expect(res.body.errors[0]).toEqual({
        path: 'interestRatePct',
        message: 'At most 2 decimal places',
      });
    });
  });

  describe('changes', () => {
    it('adds a lender, retired at first, so calculations are unchanged', async () => {
      const res = await http()
        .post('/api/admin/lenders')
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send(LENDER)
        .expect(201);
      expect(res.body).toMatchObject({ ...LENDER, updatedAt: expect.any(String) });

      const calc = await http().post('/api/calculate').send(CASE_1).expect(200);
      expect((calc.body as BorrowingComparison).results).toHaveLength(3);
    });

    it('refuses a duplicate id or name (409) and says which', async () => {
      const dupId = await http()
        .post('/api/admin/lenders')
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send({ ...LENDER, name: 'E2E Another' })
        .expect(409);
      expect(dupId.body.errors).toEqual([
        { path: 'id', message: 'A lender with this id already exists' },
      ]);

      const dupName = await http()
        .post('/api/admin/lenders')
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send({ ...LENDER, id: `${PREFIX}other`, name: 'Lender A' })
        .expect(409);
      expect(dupName.body.errors[0].path).toBe('name');
    });

    it('activating the lender adds it to the next calculation, with the same result as Lender A', async () => {
      await http()
        .put(`/api/admin/lenders/${LENDER.id}`)
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send({ ...rules, isActive: true })
        .expect(200);
      try {
        const calc = await http().post('/api/calculate').send(CASE_1).expect(200);
        const byId = Object.fromEntries(
          (calc.body as BorrowingComparison).results.map((r) => [r.lenderId, r.maxBorrowing]),
        );
        expect(byId[LENDER.id]).toBe(579_000); // same rules as A → same answer as A in case 1
        expect(byId['lender-a']).toBe(579_000);
      } finally {
        // Retire it again straight away.
        await http()
          .put(`/api/admin/lenders/${LENDER.id}`)
          .set(ADMIN_TOKEN_HEADER, TOKEN)
          .send({ ...rules, isActive: false });
      }
    });

    it('edits a rule and it is stored exactly', async () => {
      const res = await http()
        .put(`/api/admin/lenders/${LENDER.id}`)
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send({ ...rules, interestRatePct: 6.19 })
        .expect(200);
      expect(res.body.interestRatePct).toBe(6.19);

      const list = await http().get('/api/admin/lenders').expect(200);
      const stored = list.body.find((l: AdminLender) => l.id === LENDER.id);
      expect(stored).toMatchObject({ interestRatePct: 6.19, isActive: false });
    });

    it('refuses renaming to a name another lender uses (409)', async () => {
      await http()
        .put(`/api/admin/lenders/${LENDER.id}`)
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send({ ...rules, name: 'Lender B' })
        .expect(409);
    });

    it('returns 404 for an unknown lender', async () => {
      await http()
        .put(`/api/admin/lenders/${PREFIX}missing`)
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .send(rules)
        .expect(404);
    });

    it('has no delete endpoint: lenders are retired instead', async () => {
      await http()
        .delete(`/api/admin/lenders/${LENDER.id}`)
        .set(ADMIN_TOKEN_HEADER, TOKEN)
        .expect(404);
    });
  });
});
