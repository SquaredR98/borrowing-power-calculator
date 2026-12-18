import type { Evidence } from '@bp/shared';

import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

/** "+$47,000", "−$5,000", "no change" */
function changeText(amount: number): string {
  if (amount === 0) return 'no change';
  return `${amount > 0 ? '+' : '−'}${formatCurrency(Math.abs(amount))}`;
}

/**
 * The calculations behind an answer, so the broker can check the numbers.
 * Every figure here comes straight from the server's calculator.
 */
export function EvidenceView({ evidence }: { evidence: Evidence }) {
  if (evidence.kind === 'constraints') {
    return (
      <figure className="border bg-background text-xs">
        <figcaption className="border-b px-2.5 py-1.5 font-medium">
          {evidence.title}
          <span className="font-normal text-muted-foreground">
            {' '}
            · now {formatCurrency(evidence.currentBest)}
          </span>
        </figcaption>
        <table className="w-full tabular-nums">
          <tbody>
            {evidence.levers.map((l) => (
              <tr key={l.label} className="border-b last:border-b-0">
                <td className="px-2.5 py-1">{l.label}</td>
                <td className="px-2.5 py-1 text-right">{formatCurrency(l.bestMaxBorrowing)}</td>
                <td
                  className={cn(
                    'px-2.5 py-1 text-right',
                    l.change > 0 ? 'font-medium' : 'text-muted-foreground',
                  )}
                >
                  {changeText(l.change)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
    );
  }

  return (
    <figure className="border bg-background text-xs">
      <figcaption className="border-b px-2.5 py-1.5 font-medium">{evidence.title}</figcaption>
      <table className="w-full tabular-nums">
        <tbody>
          {evidence.results.map((r) => (
            <tr
              key={r.lenderId}
              className={cn(
                'border-b last:border-b-0',
                evidence.bestLenderIds.includes(r.lenderId) && 'font-medium',
              )}
            >
              <td className="px-2.5 py-1">{r.lenderName}</td>
              <td className="px-2.5 py-1 text-right">{formatCurrency(r.maxBorrowing)}</td>
              <td className="px-2.5 py-1 text-right text-muted-foreground">
                {r.negativeSurplus ? 'no surplus' : r.limitApplied === 'dti' ? 'DTI' : 'servicing'}
              </td>
              <td
                className={cn('px-2.5 py-1 text-right', r.change === 0 && 'text-muted-foreground')}
              >
                {changeText(r.change)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
