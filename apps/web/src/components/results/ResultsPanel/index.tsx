import type { BorrowingComparison, ClientInput } from '@bp/shared';

import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

import { BreakdownTable } from '../BreakdownTable';
import { LenderCard } from '../LenderCard';
import styles from './styles.module.css';

/** Headline sentence: who lends the most, or why nobody can. */
function Summary({ comparison }: { comparison: BorrowingComparison }) {
  const best = comparison.results.filter((r) => comparison.bestLenderIds.includes(r.lenderId));

  if (best.length === 0) {
    const allNegative = comparison.results.every((r) => r.negativeSurplus);
    return (
      <div>
        <p className={styles.kicker}>No lender can offer a loan</p>
        <p className={styles.noLoan}>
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
      <p className={styles.kicker}>Highest offer{best.length > 1 ? 's (tied)' : ''}</p>
      <p className={styles.headline}>
        {names} <span className={styles.separator}>·</span>{' '}
        <span className={styles.amount}>{formatCurrency(best[0].maxBorrowing)}</span>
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
    <div className={cn(styles.panel, stale && styles.stale)} aria-busy={stale}>
      <Summary comparison={comparison} />

      <section aria-labelledby="comparison-heading" className={styles.comparison}>
        <h2 id="comparison-heading" className={styles.heading}>
          Lender comparison
        </h2>
        <div className={styles.cards}>
          {comparison.results.map((r) => (
            <LenderCard
              key={r.lenderId}
              result={r}
              isBest={comparison.bestLenderIds.includes(r.lenderId)}
              grossAnnualIncome={input.grossAnnualIncome}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="breakdown-heading" className={styles.breakdown}>
        <div>
          <h2 id="breakdown-heading" className={styles.heading}>
            Why the numbers differ
          </h2>
          <p className={styles.intro}>
            Each lender&apos;s calculation, step by step. The highlighted limit is the one that
            applied.
          </p>
        </div>
        <BreakdownTable input={input} results={comparison.results} />
      </section>
    </div>
  );
}
