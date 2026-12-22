# Borrowing Power Calculator

A web app that shows how much a property investor can borrow from three lenders, each applying its own rules, and lets a broker ask questions about the result in plain English.

**Live:** _to be added after deployment_ · **API health:** _to be added_

| Brief requirement                                                                                 | Status                                                                                   |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Client details form with validation                                                               | ✅ shared zod schema in the browser and the API                                          |
| Lender rules in the database, not in code                                                         | ✅ adding a lender is a data change                                                      |
| Calculation rules, the 9 reference cases exact                                                    | ✅ unit tests, exact to the cent                                                         |
| Results: side by side, best highlighted, per-lender breakdown, mobile                             | ✅                                                                                       |
| Saved scenarios: save, list, reopen, edit, recalculate                                            | ✅                                                                                       |
| AI assistant: tool calling for every number, numbers shown, in scope, graceful failure, keys safe | ✅                                                                                       |
| Docker image, GitHub Actions build and deploy                                                     | ✅ pipeline ready; live once hosting accounts are connected                              |
| Tests (Vitest)                                                                                    | ✅ 114 API unit + 14 web unit + 44 end-to-end                                            |
| Stretch: logging for every AI call                                                                | ✅                                                                                       |
| Stretch: evaluation set (10 questions + scoring script)                                           | ✅ 10/10 on three runs with the local model ([apps/api/evals](apps/api/evals/README.md)) |
| Stretch: admin screen for lender rules                                                            | ✅ `/admin`: anyone can view; adding, editing and retiring need the admin token          |
| Stretch: PDF export                                                                               | ✅ **Download PDF** on the results: built and calculated by the server                   |

---

## Run it locally

Requirements: **Node 24+**, **pnpm 10**, **Docker**. Optional: **Ollama** for the AI assistant without an API key.

```bash
pnpm install                                   # also builds packages/shared and the Prisma client
pnpm db:up                                     # Postgres 17 in Docker on localhost:5433
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm db:migrate                                # apply migrations
pnpm db:seed                                   # insert Lenders A, B and C
pnpm dev                                       # web → http://localhost:3000 · api → http://localhost:4000/api
```

**AI assistant locally:** install [Ollama](https://ollama.com), run `ollama pull qwen3:4b-instruct`, and keep it running (`OLLAMA_URL` in `apps/api/.env` points at it). Without Ollama, open the chat's key icon and enter your own Anthropic API key.

**Tests:**

```bash
pnpm --filter @bp/api test       # unit: the 9 reference cases, edge cases, validation, AI tools, number checks
pnpm --filter @bp/api test:e2e   # HTTP tests against the real app and database (needs pnpm db:up)
pnpm lint && pnpm format:check   # lint (incl. layering rules) and formatting
pnpm --filter @bp/api eval       # AI evaluation: 10 questions against the real model (Ollama, or EVAL_ANTHROPIC_KEY)
```

**Docker image of the API:**

```bash
docker build -f apps/api/Dockerfile -t borrowing-power-api .
docker run -p 4000:4000 -e DATABASE_URL="postgresql://bp:bp@host.docker.internal:5433/borrowing_power?schema=public" borrowing-power-api
```

On start the container applies migrations, adds any missing lenders, then serves the API.

**Adding a lender (no code change):** lender rules live in the `lenders` table, so a new lender is a new row. It then appears everywhere: the comparison cards, the breakdown, saved scenarios and the assistant.

The easiest way is the **Lender rules** screen at `/admin` (the sliders icon in the calculator's header). Anyone can view the rules; to add, edit, retire or reactivate a lender, set `ADMIN_TOKEN` in `apps/api/.env` (16+ characters), restart the API, and enter the token on the screen. It is kept in that tab's memory only. On Render the token is generated for you (copy it from the dashboard). Without a token configured, the screen is read-only.

Or with SQL:

```bash
docker exec borrowing-power-db-1 psql -U bp -d borrowing_power -c "
  INSERT INTO lenders (id, name, interest_rate_pct, assessment_buffer_pct, rental_income_share_pct,
    credit_card_commitment_pct, min_living_expenses_single, min_living_expenses_couple,
    min_living_expenses_per_dependant, max_debt_to_income, sort_order, updated_at)
  VALUES ('lender-d', 'Lender D', 5.99, 3.0, 80, 3.0, 2600, 3800, 950, 6.5, 3, now());"
```

Retire a lender without deleting it: `UPDATE lenders SET is_active = false WHERE id = 'lender-d';` (or **Retire** on the admin screen). There is deliberately no delete: retired lenders stay readable, and saved scenarios keep a snapshot of the rules they were calculated with.

---

## How it fits together

```
apps/web  (Next.js 16)  ──HTTP──►  apps/api  (NestJS 12)  ──►  PostgreSQL (Prisma 7)
form · results · chat              validation · calculator              lenders · scenarios
lender rules screen (/admin)       scenarios · AI assistant
formats numbers only               admin (token-guarded writes)
                                   PDF report
        └──────────── packages/shared: zod input schema + types ────────────┘
```

- **All maths lives in the API.** The calculator (`apps/api/src/lib/calculator/`) is a set of pure functions, one per step of the brief, with no framework or database code. The HTTP endpoint and the AI tools both call it through one service.
- **The API is layered**, and lint enforces the direction: `modules/` (controllers, services) → `data/` (repositories, mappers, the only code that touches the database) → `lib/`, `utils/` (reusable code with no Nest or database knowledge).
- **The web app** is one main screen: the form as a sidebar, results on the right, the chat beside or over the results. A second page, `/admin`, shows and edits the lender rules. Each component is a folder with `index.tsx` and a `styles.module.css` that uses Tailwind via `@apply`.

**Stack:** TypeScript everywhere · Next.js 16, React 19, Tailwind 4, shadcn/ui · NestJS 12 · Prisma 7, PostgreSQL 17 · zod 4 · Vitest · Anthropic SDK and Ollama · Docker · GitHub Actions · Render, Vercel, Neon.

---

## Main design decisions and trade-offs

**Calculation**

- **Pure, step-by-step calculator.** It reads like the brief, is trivially unit-tested, and is reused by the API and the AI tools. _Trade-off:_ a few values are computed twice; negligible for three lenders.
- **Every result carries its intermediate values and a snapshot of the lender's rules.** The breakdown can explain each number ("80% of $2,400"), and saved scenarios stay explainable after a rate change.
- **Money uses JavaScript numbers**, rounded at defined points (to the cent; to cents before flooring to $1,000, so float noise can't cost $1,000). _Trade-off:_ production lending code should use integer cents or a decimal library (see Known gaps).

**Data**

- **snake_case in the database, camelCase in TypeScript** via `@map`/`@@map`. The switch was done with a hand-written migration that renames tables and columns, because Prisma's generated version would have dropped them.
- **Lender rules are `Decimal` columns** (6.09 stored exactly), mapped to numbers in one place, so the calculator never depends on Prisma. `isActive` and `sortOrder` allow retiring and reordering lenders.
- **The PDF is built on the server.** `POST /api/reports/borrowing-power` takes the inputs, recalculates with the same `CalculatorService` as the screen, and lays the results out with PDFKit: summary, the ten inputs, every step per lender with the applied limit highlighted, and the rules each lender used. The report's text is built by a pure function and unit-tested as strings, separately from the drawing. _Trade-offs:_ PDFKit's built-in Helvetica keeps the file tiny (about 4 KB) and needs no font files or headless browser, but only covers Latin-1, so a lender name in another script wouldn't print; and a report for a reopened scenario uses today's lender rules, like pressing Calculate.
- **The admin screen guards writes, not reads.** The rules are already public through `/api/lenders`, so viewing is open; every change needs the `x-admin-token` header, checked on the server in constant time. With no token configured, changes are refused (403) rather than allowed. Input is validated with the same shared schema in the form and the API, including "at most 2 decimal places", so the database never silently rounds a rate. _Trade-off:_ one shared token, not user accounts; fine for a single broker office, but production would use real sign-in, roles and an audit log of who changed which rule.
- **Scenarios store the inputs and results as JSON.** A new client input needs no migration, and stored inputs are re-validated when read. _Trade-off:_ you can't query inside scenarios (e.g. "all clients earning over $150k").
- **The server always recalculates when a scenario is saved.** The browser sends only a name and inputs; results sent by a client are ignored (tested).

**API and front end**

- **One zod schema for the form and the API.** The browser and server can't disagree about what's valid, and API errors come back as `{ path, message }`, so the form shows them under the right field.
- **Layout built for a broker's workflow:** the form as a fixed sidebar for edit-and-recalculate, fields two per row based on the sidebar's own width (container queries), a pinned Calculate bar, a two-step flow on mobile, and a step-by-step comparison table that highlights which limit applied.
- **CSS modules with `@apply`.** Markup stays readable, and each component's styling lives in one place. _Trade-off:_ more files, styling isn't inline, and a module class always beats a utility class on the same element. A pixel-diff check across 15 screens confirmed the conversion changed nothing visually, apart from one bug it fixed.

**AI assistant**

- **The model never does arithmetic.** Two tools, `calculate_borrowing_power` (what-ifs) and `rank_borrowing_constraints` (what helps most), run the real calculator. Tool results reach the model pre-formatted, with differences already computed ("+$47,000"), so it copies figures rather than calculating them.
- **Every answer is checked.** The server pulls each amount out of the reply and compares it with the numbers the model was given. Mismatches are flagged in the UI ("Check $9,000: this did not come from the calculator"), not hidden.
- **An evaluation set measures it.** Ten questions scored on facts rather than wording: the right tool, **exactly** the right inputs changed, the key figure quoted, zero unverified numbers, out-of-scope questions declined. The local 4B model scores 10/10 on three consecutive runs. _Trade-off:_ it needs a real model, so it runs on demand rather than in CI (the scorer itself is unit-tested in CI).
- **The calculations behind each answer are shown** as tables under it, so a broker can check them.
- **What each question sends:** the client on screen and **this one conversation**: the earlier questions and answers as plain text, at most the last 20 messages. Nothing from other scenarios or sessions is sent, the server stores nothing, and a new scenario starts a new conversation. Earlier tool results aren't resent, so a follow-up that needs a number recalculates it rather than trusting an earlier answer's text. _Trade-off:_ the server stays stateless and private, but a reload loses the conversation (see Known gaps).
- **One server-side loop for two providers:** Ollama (local, free) and Claude via the official SDK. _Trade-off:_ a hand-written loop instead of the SDK's beta tool runner, so both providers share the same code and tests.
- **No server API key.** A broker uses their own Anthropic key: it's kept only in the page's memory, sent per request over HTTPS, and never stored, logged or returned (an e2e test checks it isn't echoed). HTTPS is enforced on both sides: the web app refuses to send a key to an address that isn't `https://` (or `localhost` in development), and in production the API rejects a key that arrived over plain HTTP. "API keys never reach the browser" is about the server's secrets; a user's own key necessarily starts in their browser. _Trade-off:_ reviewers need their own key to try Claude on the live site.
- **Stays in scope by system prompt:** it declines financial advice and unrelated questions. Checked on the local model.
- **Failures are typed** (`timeout`, `unavailable`, `invalid_key`, `rate_limited`, …) and shown only in the chat with a retry button; the calculator, results and saving keep working (tested).
- **Every AI call is logged** with the prompt version, tools used, time, tokens and estimated cost. The question, the answer and the key are never logged.

**Shipping**

- **The container is self-sufficient:** it migrates and seeds on start (adding only missing lenders, never overwriting edits), runs as a non-root user, and has a health check.
- **CI deploys only after everything passes:** type checks, lint, format check, unit and e2e tests on a real Postgres, then a smoke test of the real container. Deployment triggers Render, **waits until `/api/health` reports the new commit**, checks reference case 1 against the live API, then deploys the web with the Vercel CLI.

---

## How I used AI tools

I built this with **Claude Code** (Anthropic) in VS Code. Honestly: **Claude wrote nearly all of the code and tests.** My role was to set the direction and constraints, make the product and architecture decisions, and review each milestone, both the walkthrough and the running app, before it was committed. Commits Claude wrote carry a `Co-Authored-By: Claude` line.

**What I decided or changed**

| Area              | My input                                                                                                                                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Way of working    | Milestone-by-milestone commits for a real history; every decision written down                                                                                                                                                                                                   |
| Database naming   | I started mapping the database columns to snake_case in the Prisma schema; Claude reviewed it (three typos, and Prisma's generated migration would have dropped the tables), then completed it with a hand-written migration that renames tables and columns without losing data |
| UI                | Form as a fixed sidebar (1/3 form, 2/3 results), two fields per row, a two-step mobile flow with the CTA pinned to the bottom; later, a deep-teal brand colour and small rounded corners (replacing an earlier square, black-and-white look)                                     |
| API structure     | Split into a data layer (repositories, mappers), feature modules (controllers, services) and lib/utils for reusable code, with lint rules so the structure can't erode                                                                                                           |
| Front-end styling | Each component as `Component/index.tsx` + `styles.module.css` with Tailwind via `@apply`                                                                                                                                                                                         |
| Code style        | Formatting rules for consistent, readable files: Prettier with sorted imports and Tailwind classes, checked in CI                                                                                                                                                                |
| AI provider       | Ollama for local development, with the design also fitting Claude                                                                                                                                                                                                                |
| AI credentials    | No server key: brokers bring their own, so I don't pay for others' usage. I proposed calling Claude straight from the browser; we kept it server-side instead, so the AI logic stays in one tested place                                                                         |
| Hosting           | Render for the Docker image, Vercel for the web, Neon for Postgres                                                                                                                                                                                                               |

**What was thrown away or corrected along the way**

| What                                                                                                                            | Why                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generator extras: NestJS Observe telemetry, sample controllers, starter pages, agent-instruction folders added by `prisma init` | Not needed; nothing sending data out; less to maintain                                                                                                              |
| First version of the money input                                                                                                | Reformatting on focus broke tab-then-type (digits were appended). Found in browser testing                                                                          |
| A generated font variable that pointed at itself                                                                                | The page fell back to a serif font                                                                                                                                  |
| Assistant prompts v1 and v2                                                                                                     | Tested against the real model with the brief's questions: v1 quoted one lender and contradicted itself; v2 cleared a loan's repayments but not its balance. v3 kept |
| Docking the chat at every desktop width                                                                                         | Squeezed the results at 1280px; now docks at ≥1536px and slides over below that                                                                                     |
| Calling Claude from the browser, and an encrypted key-session cookie                                                            | Rejected for a simpler server-side design with the key sent per request                                                                                             |
| Two width classes on slide-over panels                                                                                          | Found during the CSS-modules conversion: they had never applied; kept the widths users actually saw                                                                 |

**How AI output was checked:** every milestone was type-checked, linted and tested; UI work was driven in a real browser at desktop and mobile sizes with screenshots; assistant answers were checked by hand against the calculator's numbers.

---

## Assumptions where the brief was unclear

- **Ties between limits:** if the servicing limit equals the DTI limit, it's reported as `servicing`.
- **Ties between lenders:** all lenders sharing the highest maximum are highlighted (reference case 2: A and C at $935,000).
- **Surplus exactly $0** counts as "zero or negative", so $0 is lent.
- **Existing debts above the DTI cap** (a negative DTI limit): $0, limit applied = DTI.
- **0% interest rate:** repayment = principal ÷ months (the brief's formula would divide by zero). Only matters if lender rules change.
- **Rounding:** maximum borrowing is floored to $1,000 after rounding to cents; repayments are rounded half-up to the cent.
- **Input limits (mine, not the brief's):** amounts 0 to $100M, dependants 0–20 whole numbers, loan term 1–40 whole years (default 30).
- **Incomes are combined** for all applicants, as the brief's inputs suggest; there's no per-applicant breakdown.
- **Credit cards:** the input is the total _limit_, not the balance owed (the brief's commitment rule is a share of the limit).
- **The assistant's "what helps most" changes** are a fixed set (pay off loans, close cards, 10% lower expenses, 10% higher income, a 30-year term), tried one at a time.
- **No user accounts.** The brief doesn't mention users, sign-in or roles, so none were built: the calculator, scenarios and assistant are open to whoever has the URL, as a single broker office's internal tool. The admin screen (a stretch goal) is therefore protected by **one shared, static token** held on the server (`ADMIN_TOKEN`), not by per-person accounts. Real accounts with roles and an audit trail are listed under Known gaps.
- **Adding a lender is a data operation.** The brief requires lenders to be addable "without changing code"; storing the rules in the database meets that. The admin screen (a stretch goal) is a convenience on top: it writes the same rows an SQL insert would.
- **New lenders, not new kinds of rule.** "Without changing code" is taken to mean a new lender using the existing rule types (rate, buffer, rental share, card commitment, living-expense minimums, DTI). A new _kind_ of rule, such as a minimum assessment-rate floor, changes the calculation, so it needs a migration and a code change.

---

## Known gaps and what I'd do next

| Gap                                                                                                                                                                              | Next step                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| The admin screen uses one shared token and keeps no history of rule changes                                                                                                      | Real sign-in with roles, and an audit table of who changed which rule and when                                                |
| The small local model sometimes gets comparison words wrong (e.g. calls Lender C's 6.29% rate "lower"), though every number is right; the evaluation scores facts, not reasoning | Hand the model ready-made comparison phrases from the tools, as it already gets the numbers; score explanations with a rubric |
| The AI evaluation isn't in CI (it needs a real model)                                                                                                                            | Run it nightly against Claude with a CI-held key, and fail on a score drop                                                    |
| Money as floats                                                                                                                                                                  | Integer cents or a decimal library throughout the calculator                                                                  |
| No warning when net monthly income × 12 exceeds gross annual (a likely typo)                                                                                                     | A non-blocking hint under the field                                                                                           |
| Editing the form after a result doesn't flag the results as stale, and Save stores the last _calculated_ inputs                                                                  | A "details changed, recalculate" banner                                                                                       |
| The assistant endpoint isn't rate limited; answers aren't streamed                                                                                                               | `@nestjs/throttler`; server-sent events                                                                                       |
| Chat history isn't saved with a scenario                                                                                                                                         | Store it alongside the scenario                                                                                               |
| The scenario list has no search or pagination, and concurrent edits are last-write-wins                                                                                          | Query + paging; reject stale updates with 409                                                                                 |
| The Docker image is ~870 MB (the Prisma CLI is kept for start-up migrations)                                                                                                     | Run migrations as a one-off job                                                                                               |
| Render's free tier sleeps after ~15 min idle (~50 s cold start)                                                                                                                  | A paid instance, or a keep-alive ping                                                                                         |
| End-to-end tests use the development database (they clean up after themselves)                                                                                                   | A dedicated test database                                                                                                     |
| GitHub Actions are pinned to major versions                                                                                                                                      | Pin to commit SHAs                                                                                                            |
