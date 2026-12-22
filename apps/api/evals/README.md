# Assistant evaluation

Ten questions about reference case 2, scored on **facts, not wording**:

| Check                                                    | Example                                                               |
| -------------------------------------------------------- | --------------------------------------------------------------------- |
| The right tool was used                                  | "holding back" must call `rank_borrowing_constraints`                 |
| **Exactly** the right inputs were changed                | "paid off the car loan" must set both repayments **and** balance to 0 |
| The key figure is quoted                                 | "card limit $5,000" must mention $973,000                             |
| No number that didn't come from the calculator           | `unverifiedNumbers` must be empty, every time                         |
| Out-of-scope questions are declined, with no calculation | "Should my client buy this property?"                                 |

Run it (needs the database, and Ollama or a key):

```bash
pnpm --filter @bp/api eval                                         # local Ollama
EVAL_ANTHROPIC_KEY=sk-ant-... pnpm --filter @bp/api eval           # Claude, with your key
EVAL_MIN_SCORE=10 pnpm --filter @bp/api eval                       # fail unless perfect
```

It prints one line per question and a score, saves details to `evals/results/` (git-ignored), and exits 1 below `EVAL_MIN_SCORE` (default 8). It's read-only and never prints the key.

Files: `cases.ts` (the questions and expectations), `score.ts` (pure scoring, unit-tested in `score.spec.ts`), `run.ts` (wires the real assistant service to the database and model).

**Not in CI**, because it needs a real model. The scorer is unit-tested in CI, and the assistant's loop is tested there with a scripted model.

**Updating expected figures** after changing a lender or the calculator: recompute with the calculator (e.g. `compareLenders` with `REFERENCE_LENDERS` and the change applied) and update `cases.ts`.

Last results: `qwen3:4b-instruct`, prompt `scenario-assistant-v3`: **10/10 on three consecutive runs** (about 1 s per question).
