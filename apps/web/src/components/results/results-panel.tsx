import type { BorrowingComparison, ClientInput } from '@bp/shared';

import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

import { BreakdownTable } from './breakdown-table';
import { LenderCard } from './lender-card';

/** Headline sentence: who lends the most, or why nobody can. */
function Summary({ comparison }: { comparison: BorrowingComparison }) {
  const best = comparison.results.filter((r) => comparison.bestLenderIds.includes(r.lenderId));

  if (best.length === 0) {
    const allNegative = comparison.results.every((r) => r.negativeSurplus);
    return (
      <div>
        <p className="text-sm text-muted-foreground">No lender can offer a loan</p>
        <p className="mt-1 text-lg font-medium">
          {allNegative
            ? 'Every lender finds no monthly surplus after expenses and existing debts.'
            : 'Existing debts or income limits leave nothing to lend.'}
        </p>
      </div>
    );
  }

  const names = best.map((r) => r.lenderName).join(' and ');
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Highest offer{best.length > 1 ? 's (tied)' : ''}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
        {names} <span className="text-muted-foreground">·</span>{' '}
        <span className="tabular-nums">{formatCurrency(best[0].maxBorrowing)}</span>
      </p>
    </div>
  );
}

interface ResultsPanelProps {
  comparison: BorrowingComparison;
  input: ClientInput;
  /** True while a recalculation is in flight: keep showing old numbers, dimmed. */
  stale?: boolean;
}

export function ResultsPanel({ comparison, input, stale }: ResultsPanelProps) {
  return (
    <div className={cn('grid gap-8 transition-opacity', stale && 'opacity-50')} aria-busy={stale}>
      <Summary comparison={comparison} />

      <section aria-labelledby="comparison-heading" className="@container grid gap-3">
        <h2
          id="comparison-heading"
          className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
        >
          Lender comparison
        </h2>
        <div className="grid gap-3 @lg:grid-cols-3">
          {comparison.results.map((r) => (
            <LenderCard
              key={r.lenderId}
              result={r}
              isBest={comparison.bestLenderIds.includes(r.lenderId)}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="breakdown-heading" className="grid gap-3">
        <div>
          <h2
            id="breakdown-heading"
            className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
          >
            Why the numbers differ
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Each lender&apos;s calculation, step by step. The highlighted limit is the one that
            applied.
          </p>
        </div>
        <BreakdownTable input={input} results={comparison.results} />
      </section>
    </div>
  );
}
