import type { LenderResult } from '@bp/shared';

import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatCurrencyCents, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

import { limitLabel, limitReason } from './limit';

/** One lender's headline: maximum borrowing, repayment, and what limited it. */
export function LenderCard({ result, isBest }: { result: LenderResult; isBest: boolean }) {
  const zero = result.maxBorrowing === 0;
  return (
    <article
      aria-label={`${result.lenderName}${isBest ? ', highest offer' : ''}`}
      className={cn(
        'relative flex flex-col gap-4 border bg-card p-4 @3xl:p-5',
        isBest && 'border-foreground ring-1 ring-foreground',
      )}
    >
      <header className="flex items-center justify-between gap-2">
        <h3 className="font-medium">{result.lenderName}</h3>
        {isBest && <Badge>Highest</Badge>}
      </header>

      <div>
        <p
          className={cn(
            'text-2xl font-semibold tracking-tight tabular-nums @3xl:text-3xl',
            zero && 'text-muted-foreground',
          )}
        >
          {formatCurrency(result.maxBorrowing)}
        </p>
        <p className="text-xs text-muted-foreground">Maximum borrowing</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 border-t pt-4 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Repayment</dt>
          <dd className="font-medium tabular-nums">
            {formatCurrencyCents(result.monthlyRepayment)}
            <span className="text-xs font-normal text-muted-foreground"> / mo</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Interest rate</dt>
          <dd className="font-medium tabular-nums">
            {formatPercent(result.rules.interestRatePct)}
          </dd>
        </div>
      </dl>

      <div className="mt-auto border-t pt-4">
        <Badge
          variant={
            result.limitApplied === 'dti' && !result.negativeSurplus ? 'secondary' : 'outline'
          }
        >
          {limitLabel(result)}
        </Badge>
        <p className="mt-2 text-xs text-muted-foreground">{limitReason(result)}</p>
      </div>
    </article>
  );
}
