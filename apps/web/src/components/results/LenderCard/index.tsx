import type { LenderResult } from '@bp/shared';

import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatCurrencyCents, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

import { limitLabel, limitReason } from '../limit';
import styles from './styles.module.css';

/** One lender's headline: maximum borrowing, repayment, and what limited it. */
export function LenderCard({
  result,
  isBest,
  grossAnnualIncome,
}: {
  result: LenderResult;
  isBest: boolean;
  grossAnnualIncome: number;
}) {
  const zero = result.maxBorrowing === 0;
  return (
    <article
      aria-label={`${result.lenderName}${isBest ? ', highest offer' : ''}`}
      className={cn(styles.card, isBest && styles.best)}
    >
      <header className={styles.header}>
        <h3 className={styles.name}>{result.lenderName}</h3>
        {isBest && <Badge>Highest</Badge>}
      </header>

      <div>
        <p className={cn(styles.amount, zero && styles.muted)}>
          {formatCurrency(result.maxBorrowing)}
        </p>
        <p className={styles.caption}>Maximum borrowing</p>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt className={styles.factLabel}>Repayment</dt>
          <dd className={styles.factValue}>
            {formatCurrencyCents(result.monthlyRepayment)}
            <span className={styles.unit}> / mo</span>
          </dd>
        </div>
        <div>
          <dt className={styles.factLabel}>Interest rate</dt>
          <dd className={styles.factValue}>{formatPercent(result.rules.interestRatePct)}</dd>
        </div>
      </dl>

      <div className={styles.limit}>
        <Badge
          variant={
            result.limitApplied === 'dti' && !result.negativeSurplus ? 'secondary' : 'outline'
          }
        >
          {limitLabel(result)}
        </Badge>
        <p className={styles.reason}>{limitReason(result, grossAnnualIncome)}</p>
      </div>
    </article>
  );
}
