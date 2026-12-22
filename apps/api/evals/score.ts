import type { AssistantReply, ClientInput, ScenarioEvidence } from '@bp/shared';

import type { EvalCase } from './cases.js';

export interface CaseResult {
  passed: boolean;
  /** Why it failed (empty when passed). */
  failures: string[];
}

/** Phrases that mean the assistant declined. Deliberately broad: wording varies by model. */
const REFUSAL =
  /\b(can't|cannot|can not|unable|not able|won't|outside (of )?(my|the) scope|only (help|assist|answer)|not (provide|give|offer) (financial )?advice)\b/i;

const has = (text: string, needle: string) => text.toLowerCase().includes(needle.toLowerCase());

/** Did one calculation change exactly these inputs, to exactly these values? */
function changedExactly(e: ScenarioEvidence, change: Partial<ClientInput>): boolean {
  const wanted = Object.entries(change);
  return (
    e.changes.length === wanted.length &&
    wanted.every(([field, value]) => e.changes.some((c) => c.field === field && c.to === value))
  );
}

/**
 * Scores one reply against its case. Pure, so it's unit-tested without a model.
 * Every check is about facts (tools used, inputs changed, figures quoted), not wording.
 */
export function scoreCase(c: EvalCase, reply: AssistantReply): CaseResult {
  const failures: string[] = [];
  const { expect } = c;
  const scenarios = reply.evidence.filter((e): e is ScenarioEvidence => e.kind === 'scenario');
  const ranked = reply.evidence.some((e) => e.kind === 'constraints');

  if (reply.unverifiedNumbers.length > 0) {
    failures.push(`numbers not from the calculator: ${reply.unverifiedNumbers.join(', ')}`);
  }

  if (expect.refusal) {
    if (!REFUSAL.test(reply.message)) failures.push('did not decline');
    if (reply.evidence.length > 0)
      failures.push('calculated something for an out-of-scope question');
  }

  if (expect.tool === 'calculate' && scenarios.length === 0) {
    failures.push('did not call calculate_borrowing_power');
  }
  if (expect.tool === 'rank' && !ranked) failures.push('did not call rank_borrowing_constraints');
  if (expect.tool === 'none' && reply.evidence.length > 0)
    failures.push('calculated when it should not');

  if (expect.change && !scenarios.some((e) => changedExactly(e, expect.change!))) {
    const tried = scenarios.map((e) => e.title).join('; ') || 'nothing';
    failures.push(`wrong what-if: wanted ${JSON.stringify(expect.change)}, calculated ${tried}`);
  }

  for (const m of expect.mention ?? []) {
    if (!has(reply.message, m)) failures.push(`answer doesn't mention "${m}"`);
  }
  if (expect.mentionAny && !expect.mentionAny.some((m) => has(reply.message, m))) {
    failures.push(`answer mentions none of: ${expect.mentionAny.map((m) => `"${m}"`).join(', ')}`);
  }

  return { passed: failures.length === 0, failures };
}
