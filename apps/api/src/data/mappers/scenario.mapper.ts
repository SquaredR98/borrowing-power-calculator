import {
  ClientInputSchema,
  type BorrowingComparison,
  type Scenario,
  type ScenarioSummary,
} from '@bp/shared';

import type { Scenario as ScenarioRow } from '../generated/prisma/client.js';

/**
 * Database row → API shape.
 * `input` is JSON in the database, so it's re-validated here: if an old row
 * doesn't match today's schema we fail loudly instead of returning bad data.
 * (Defaults such as loanTermYears are filled in for older rows.)
 */
export function toScenario(row: ScenarioRow): Scenario {
  return {
    id: row.id,
    name: row.name,
    input: ClientInputSchema.parse(row.input),
    comparison: row.comparison as unknown as BorrowingComparison,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toScenarioSummary(row: ScenarioRow): ScenarioSummary {
  const comparison = row.comparison as unknown as BorrowingComparison;
  const best = comparison.results.filter((r) => comparison.bestLenderIds.includes(r.lenderId));
  return {
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt.toISOString(),
    bestAmount: best[0]?.maxBorrowing ?? 0,
    bestLenderNames: best.map((r) => r.lenderName),
  };
}
