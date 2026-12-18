import {
  ClientInputSchema,
  type BorrowingComparison,
  type ClientInput,
  type ConstraintsEvidence,
  type Evidence,
  type InputChange,
  type ScenarioEvidence,
} from '@bp/shared';

import type { ToolCall, ToolSpec } from '../../../lib/llm/llm.types.js';
import { limitLabel, money, signedMoney } from '../../../utils/format.js';

/** Anything that can calculate a comparison: CalculatorService in the app, a stub in tests. */
export interface Calculator {
  calculate(input: ClientInput): Promise<BorrowingComparison>;
}

/** What each client input means, for the tool schema and for readable change labels. */
const FIELDS: Record<
  keyof ClientInput,
  { label: string; description: string; kind: 'money' | 'integer' | 'enum' }
> = {
  applicantType: { label: 'Applicants', description: '"single" or "couple"', kind: 'enum' },
  dependants: {
    label: 'Dependants',
    description: 'Number of dependants (whole number)',
    kind: 'integer',
  },
  netMonthlyIncome: {
    label: 'Net monthly income',
    description: 'After-tax income of all applicants, $ per month',
    kind: 'money',
  },
  grossAnnualIncome: {
    label: 'Gross annual income',
    description: 'Before-tax income of all applicants, $ per year',
    kind: 'money',
  },
  rentalMonthlyIncome: {
    label: 'Rental income',
    description: 'Rent from investment properties, $ per month',
    kind: 'money',
  },
  declaredMonthlyExpenses: {
    label: 'Declared living expenses',
    description: 'Living expenses the client declares, $ per month',
    kind: 'money',
  },
  existingMonthlyRepayments: {
    label: 'Existing loan repayments',
    description:
      'Repayments on car, personal and other home loans, $ per month. Set to 0 if a loan is paid off.',
    kind: 'money',
  },
  existingLoanBalances: {
    label: 'Existing loan balances',
    description: 'Total owed on those loans, $. Set to 0 if paid off.',
    kind: 'money',
  },
  creditCardLimits: {
    label: 'Credit card limits',
    description: 'Total of all credit card limits, $',
    kind: 'money',
  },
  loanTermYears: {
    label: 'Loan term',
    description: 'New loan term in years (1 to 40)',
    kind: 'integer',
  },
};

const FIELD_NAMES = Object.keys(FIELDS) as (keyof ClientInput)[];

export const TOOL_NAMES = {
  calculate: 'calculate_borrowing_power',
  constraints: 'rank_borrowing_constraints',
} as const;

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: TOOL_NAMES.calculate,
    description:
      'Recalculate borrowing power for every lender with some client inputs changed (a "what if"). ' +
      'Pass ONLY the inputs that change; everything else stays as in the current scenario. ' +
      "Returns each lender's new maximum borrowing, the limit that applied, the monthly repayment, " +
      'and the change versus the current scenario. Call with no arguments to get the current results.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: Object.fromEntries(
        FIELD_NAMES.map((name) => {
          const f = FIELDS[name];
          const type =
            f.kind === 'enum'
              ? { type: 'string', enum: ['single', 'couple'] }
              : { type: f.kind === 'integer' ? 'integer' : 'number', minimum: 0 };
          return [name, { ...type, description: f.description }];
        }),
      ),
    },
  },
  {
    name: TOOL_NAMES.constraints,
    description:
      "Find which of the client's circumstances is holding their borrowing back the most. " +
      'Tries common changes one at a time (paying off existing loans, closing credit cards, ' +
      '10% lower living expenses, 10% higher income, a 30-year term) and ranks them by how much ' +
      'they raise the best offer. Takes no arguments.',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
  },
];

export interface ToolOutcome {
  /** What the model reads (compact JSON with pre-formatted amounts, so it copies rather than computes). */
  content: string;
  isError: boolean;
  /** What the broker sees under the answer. */
  evidence?: Evidence;
}

/**
 * The assistant's tools for one conversation turn, bound to the current scenario.
 * All maths happens here, through the real calculator; the model only reads results.
 */
export class ScenarioTools {
  constructor(
    private readonly calculator: Calculator,
    private readonly base: ClientInput,
    private readonly baseComparison: BorrowingComparison,
  ) {}

  async run(call: ToolCall): Promise<ToolOutcome> {
    switch (call.name) {
      case TOOL_NAMES.calculate:
        return this.calculateWithChanges(call.arguments);
      case TOOL_NAMES.constraints:
        return this.rankConstraints();
      default:
        return error(
          `Unknown tool "${call.name}". Use ${TOOL_NAMES.calculate} or ${TOOL_NAMES.constraints}.`,
        );
    }
  }

  private async calculateWithChanges(args: unknown): Promise<ToolOutcome> {
    const overrides = isObject(args) ? pick(args, FIELD_NAMES) : {};
    const parsed = ClientInputSchema.safeParse({ ...this.base, ...overrides });
    if (!parsed.success) {
      // Returned to the model so it can correct itself; nothing is calculated.
      return error(
        `Invalid inputs: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
      );
    }
    const input = parsed.data;
    const comparison = await this.calculator.calculate(input);
    const changes = describeChanges(this.base, input);

    const evidence: ScenarioEvidence = {
      kind: 'scenario',
      title: changes.length ? changes.map(changeText).join(', ') : 'Current scenario',
      changes,
      bestLenderIds: comparison.bestLenderIds,
      results: comparison.results.map((r) => {
        const before = this.baseComparison.results.find((b) => b.lenderId === r.lenderId);
        return {
          lenderId: r.lenderId,
          lenderName: r.lenderName,
          maxBorrowing: r.maxBorrowing,
          change: r.maxBorrowing - (before?.maxBorrowing ?? 0),
          limitApplied: r.limitApplied,
          negativeSurplus: r.negativeSurplus,
          monthlyRepayment: r.monthlyRepayment,
        };
      }),
    };

    const best = comparison.results.filter((r) => comparison.bestLenderIds.includes(r.lenderId));
    const forModel = {
      changes: changes.length ? changes.map(changeText) : ['none (current scenario)'],
      results: comparison.results.map((r, i) => ({
        lender: r.lenderName,
        maxBorrowing: money(r.maxBorrowing),
        changeVsCurrent: signedMoney(evidence.results[i].change),
        limitApplied: limitLabel(r),
        monthlyRepayment: money(r.monthlyRepayment, true),
        monthlySurplus: money(r.monthlySurplus),
        servicingLimit: money(r.servicingLimit),
        dtiLimit: money(r.dtiLimit),
      })),
      bestOffer: best.length
        ? `${best.map((r) => r.lenderName).join(' and ')}: ${money(best[0].maxBorrowing)}`
        : 'No lender can lend',
    };
    return { content: JSON.stringify(forModel), isError: false, evidence };
  }

  private async rankConstraints(): Promise<ToolOutcome> {
    const b = this.base;
    const levers: { label: string; changes: Partial<ClientInput> }[] = [];
    if (b.existingMonthlyRepayments > 0 || b.existingLoanBalances > 0) {
      levers.push({
        label: 'Pay off existing loans',
        changes: { existingMonthlyRepayments: 0, existingLoanBalances: 0 },
      });
    }
    if (b.creditCardLimits > 0)
      levers.push({ label: 'Close all credit cards', changes: { creditCardLimits: 0 } });
    if (b.declaredMonthlyExpenses > 0) {
      levers.push({
        label: '10% lower declared living expenses',
        changes: { declaredMonthlyExpenses: round2(b.declaredMonthlyExpenses * 0.9) },
      });
    }
    levers.push({
      label: '10% higher income',
      changes: {
        netMonthlyIncome: round2(b.netMonthlyIncome * 1.1),
        grossAnnualIncome: round2(b.grossAnnualIncome * 1.1),
      },
    });
    if (b.loanTermYears < 30)
      levers.push({ label: '30-year loan term', changes: { loanTermYears: 30 } });

    const currentBest = bestOffer(this.baseComparison);
    const ranked = await Promise.all(
      levers.map(async (l) => {
        const best = bestOffer(await this.calculator.calculate({ ...b, ...l.changes }));
        return { label: l.label, bestMaxBorrowing: best, change: best - currentBest };
      }),
    );
    ranked.sort((x, y) => y.change - x.change);

    const evidence: ConstraintsEvidence = {
      kind: 'constraints',
      title: 'What would raise the best offer most',
      currentBest,
      levers: ranked,
    };
    const top = ranked[0];
    const forModel = {
      mostHelpfulChange:
        top && top.change > 0
          ? `${top.label} (${signedMoney(top.change)}, best offer ${money(top.bestMaxBorrowing)})`
          : 'None of these changes raises the best offer',
      currentBestOffer: money(currentBest),
      limitsApplyingNow: this.baseComparison.results.map(
        (r) => `${r.lenderName}: ${limitLabel(r)}`,
      ),
      rankedChanges: ranked.map((l) => ({
        change: l.label,
        bestOfferAfter: money(l.bestMaxBorrowing),
        gain: signedMoney(l.change),
      })),
      note: 'A gain of +$0 means that change does not help, because another limit applies.',
    };
    return { content: JSON.stringify(forModel), isError: false, evidence };
  }
}

function bestOffer(c: BorrowingComparison): number {
  return Math.max(0, ...c.results.map((r) => r.maxBorrowing));
}

function describeChanges(before: ClientInput, after: ClientInput): InputChange[] {
  return FIELD_NAMES.filter((f) => before[f] !== after[f]).map((f) => ({
    field: f,
    label: FIELDS[f].label,
    from: before[f],
    to: after[f],
  }));
}

function changeText(c: InputChange): string {
  const fmt = (v: number | string) =>
    typeof v === 'number' && FIELDS[c.field as keyof ClientInput]?.kind === 'money'
      ? money(v)
      : String(v);
  return `${c.label} ${fmt(c.from)} → ${fmt(c.to)}`;
}

function pick(obj: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(([k, v]) => keys.includes(k) && v !== null && v !== undefined),
  );
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function error(message: string): ToolOutcome {
  return { content: JSON.stringify({ error: message }), isError: true };
}
