/**
 * Runs the assistant evaluation against the real model and the local database.
 *
 *   pnpm --filter @bp/api eval                      → local Ollama (OLLAMA_URL in .env)
 *   EVAL_ANTHROPIC_KEY=sk-ant-... pnpm --filter @bp/api eval   → Claude with that key
 *
 * Prints one line per question and a score; exits 1 if the score is below EVAL_MIN_SCORE
 * (default 8 of 10). Read-only: it never writes to the database. The key is never printed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

import { PrismaService } from '../src/data/prisma/prisma.service.js';
import { LendersRepository } from '../src/data/repositories/lenders.repository.js';
import { AssistantService } from '../src/modules/assistant/assistant.service.js';
import { LlmProviderFactory } from '../src/modules/assistant/llm-provider.factory.js';
import { PROMPT_VERSION } from '../src/modules/assistant/prompt.js';
import { CalculatorService } from '../src/modules/calculator/calculator.service.js';
import { EVAL_CASES, EVAL_CLIENT } from './cases.js';
import { scoreCase, type CaseResult } from './score.js';

const key = process.env.EVAL_ANTHROPIC_KEY?.trim() || undefined;
const minScore = Number(process.env.EVAL_MIN_SCORE ?? 8);

// Built by hand (no Nest container): the same classes the API uses, in the same order.
const prisma = new PrismaService();
const calculator = new CalculatorService(new LendersRepository(prisma));
const providers = new LlmProviderFactory();
const assistant = new AssistantService(calculator, providers);

const rows: (CaseResult & { id: string; question: string; durationMs: number; answer: string })[] =
  [];
let model = 'unknown';

try {
  for (const c of EVAL_CASES) {
    const started = Date.now();
    let result: CaseResult;
    let answer = '';
    try {
      const reply = await assistant.chat(
        { input: EVAL_CLIENT, messages: [{ role: 'user', content: c.question }] },
        key,
      );
      model = reply.model;
      answer = reply.message;
      result = scoreCase(c, reply);
    } catch (e) {
      result = {
        passed: false,
        failures: [`error: ${e instanceof Error ? e.message : String(e)}`],
      };
    }
    const durationMs = Date.now() - started;
    rows.push({ id: c.id, question: c.question, durationMs, answer, ...result });
    const mark = result.passed ? '✓' : '✗';
    console.log(
      `${mark} ${c.id.padEnd(20)} ${(durationMs / 1000).toFixed(1).padStart(5)}s  ${result.failures.join('; ')}`,
    );
  }
} finally {
  await prisma.$disconnect();
}

const passed = rows.filter((r) => r.passed).length;
console.log(`\nScore: ${passed}/${rows.length}  ·  model ${model}  ·  prompt ${PROMPT_VERSION}`);

// Keep a record of each run (git-ignored) to compare prompts and models over time.
mkdirSync('evals/results', { recursive: true });
const file = `evals/results/${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(
  file,
  JSON.stringify(
    { model, promptVersion: PROMPT_VERSION, passed, total: rows.length, rows },
    null,
    2,
  ),
);
console.log(`Details: apps/api/${file}`);

process.exit(passed >= minScore ? 0 : 1);
