'use client';

import { Pencil } from 'lucide-react';

import type { AdminLender } from '@bp/shared';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

import styles from './styles.module.css';

/**
 * Every lender and its rules, retired ones last. Display only: values are formatted,
 * never calculated. Edit and retire/reactivate appear once editing is unlocked.
 */
export function LendersTable({
  lenders,
  canEdit,
  busyId,
  onEdit,
  onSetActive,
}: {
  lenders: AdminLender[];
  canEdit: boolean;
  /** The lender whose retire/reactivate request is in flight. */
  busyId: string | null;
  onEdit: (lender: AdminLender) => void;
  onSetActive: (lender: AdminLender, isActive: boolean) => void;
}) {
  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <caption className={styles.caption}>
          Lender rules. Changes apply to the next calculation.
        </caption>
        <thead>
          <tr>
            <th scope="col" className={styles.th}>
              Lender
            </th>
            <th scope="col" className={styles.thNum}>
              Rate
            </th>
            <th scope="col" className={styles.thNum}>
              Buffer
            </th>
            <th scope="col" className={styles.thNum}>
              Rent counted
            </th>
            <th scope="col" className={styles.thNum}>
              Card loading
            </th>
            <th scope="col" className={styles.thNum}>
              Living min. single / couple / +dependant
            </th>
            <th scope="col" className={styles.thNum}>
              Max DTI
            </th>
            <th scope="col" className={styles.thNum}>
              Order
            </th>
            {canEdit && (
              <th scope="col" className={styles.th}>
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {lenders.map((l) => (
            <tr key={l.id} className={cn(styles.row, !l.isActive && styles.retired)}>
              <th scope="row" className={styles.lenderCell}>
                <span className={styles.name}>{l.name}</span>
                <span className={styles.id}>{l.id}</span>
                {!l.isActive && <Badge variant="outline">Retired</Badge>}
              </th>
              <td className={styles.td}>{formatPercent(l.interestRatePct)}</td>
              <td className={styles.td}>+{formatPercent(l.assessmentBufferPct)}</td>
              <td className={styles.td}>{formatPercent(l.rentalIncomeSharePct)}</td>
              <td className={styles.td}>{formatPercent(l.creditCardCommitmentPct)}</td>
              <td className={styles.td}>
                {formatCurrency(l.minLivingExpensesSingle)} /{' '}
                {formatCurrency(l.minLivingExpensesCouple)} / +
                {formatCurrency(l.minLivingExpensesPerDependant)}
              </td>
              <td className={styles.td}>{l.maxDebtToIncome}×</td>
              <td className={styles.td}>{l.sortOrder}</td>
              {canEdit && (
                <td className={styles.actions}>
                  <Button size="sm" variant="ghost" onClick={() => onEdit(l)}>
                    <Pencil aria-hidden /> Edit<span className="sr-only"> {l.name}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === l.id}
                    onClick={() => onSetActive(l, !l.isActive)}
                  >
                    {l.isActive ? 'Retire' : 'Reactivate'}
                    <span className="sr-only"> {l.name}</span>
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
