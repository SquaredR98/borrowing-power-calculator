import type { Evidence } from '@bp/shared';

import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

import styles from './styles.module.css';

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
      <figure className={styles.figure}>
        <figcaption className={styles.caption}>
          {evidence.title}
          <span className={styles.captionNote}> · now {formatCurrency(evidence.currentBest)}</span>
        </figcaption>
        <table className={styles.table}>
          <tbody>
            {evidence.levers.map((l) => (
              <tr key={l.label} className={styles.row}>
                <td className={styles.cell}>{l.label}</td>
                <td className={styles.number}>{formatCurrency(l.bestMaxBorrowing)}</td>
                <td className={cn(styles.number, l.change > 0 ? styles.gain : styles.noGain)}>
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
    <figure className={styles.figure}>
      <figcaption className={styles.caption}>{evidence.title}</figcaption>
      <table className={styles.table}>
        <tbody>
          {evidence.results.map((r) => (
            <tr
              key={r.lenderId}
              className={cn(
                styles.row,
                evidence.bestLenderIds.includes(r.lenderId) && styles.rowBest,
              )}
            >
              <td className={styles.cell}>{r.lenderName}</td>
              <td className={styles.number}>{formatCurrency(r.maxBorrowing)}</td>
              <td className={styles.numberMuted}>
                {r.negativeSurplus ? 'no surplus' : r.limitApplied === 'dti' ? 'DTI' : 'servicing'}
              </td>
              <td className={cn(styles.number, r.change === 0 && styles.noGain)}>
                {changeText(r.change)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
