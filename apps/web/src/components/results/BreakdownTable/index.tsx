'use client';

import { useState } from 'react';

import type { ClientInput, LenderResult } from '@bp/shared';

import { formatCurrency, formatCurrencyCents, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

import styles from './styles.module.css';

/**
 * Side-by-side breakdown that follows the brief's steps, so a broker can see
 * exactly where lenders diverge. Every number comes from the API; this
 * component only lays them out.
 *
 * On phones (below md) three lender columns don't fit, so buttons above the table
 * pick one lender and the others' columns are hidden with CSS. From md up, all show.
 */

interface Row {
  /** Row label in the first column. */
  heading: string;
  value: (r: LenderResult) => string;
  /** Visual emphasis: totals are bold, the binding limit is highlighted. */
  kind?: 'total' | 'final';
  /** Highlight this cell when it's the limit that applied. */
  applied?: (r: LenderResult) => boolean;
  note?: (r: LenderResult) => string | undefined;
}

function rows(input: ClientInput): { section: string; rows: Row[] }[] {
  const same = (v: string) => () => v;
  return [
    {
      section: '1 · Living expenses',
      rows: [
        {
          heading: 'Lender minimum',
          value: (r) => formatCurrency(r.minimumLivingExpenses),
          note: () =>
            `${input.applicantType === 'couple' ? 'Couple' : 'Single'} base + ${input.dependants} dependant${input.dependants === 1 ? '' : 's'}`,
        },
        {
          heading: 'Declared by client',
          value: same(formatCurrency(input.declaredMonthlyExpenses)),
        },
        {
          heading: 'Used (higher of the two)',

          value: (r) => formatCurrency(r.livingExpensesUsed),
          kind: 'total',
          note: (r) => (r.usedLenderMinimum ? 'Lender minimum used' : 'Declared figure used'),
        },
      ],
    },
    {
      section: '2 · Monthly surplus',
      rows: [
        { heading: 'Net income', value: same(formatCurrency(input.netMonthlyIncome)) },
        {
          heading: '+ Rental income counted',

          value: (r) => formatCurrency(r.rentalIncomeCounted),
          note: (r) =>
            `${formatPercent(r.rules.rentalIncomeSharePct)} of ${formatCurrency(input.rentalMonthlyIncome)}`,
        },
        { heading: '− Living expenses used', value: (r) => formatCurrency(r.livingExpensesUsed) },
        {
          heading: '− Existing repayments',
          value: same(formatCurrency(input.existingMonthlyRepayments)),
        },
        {
          heading: '− Credit card commitment',

          value: (r) => formatCurrency(r.creditCardCommitment),
          note: (r) =>
            `${formatPercent(r.rules.creditCardCommitmentPct)} of ${formatCurrency(input.creditCardLimits)}`,
        },
        {
          heading: '= Monthly surplus',
          value: (r) => formatCurrency(r.monthlySurplus),
          kind: 'total',
        },
      ],
    },
    {
      section: '3–5 · Limits',
      rows: [
        {
          heading: 'Servicing limit',

          value: (r) => formatCurrency(r.servicingLimit),
          applied: (r) => r.limitApplied === 'servicing',
          note: (r) =>
            `Surplus repays this at ${formatPercent(r.assessmentRatePct)} (${formatPercent(r.rules.interestRatePct)} + ${formatPercent(r.rules.assessmentBufferPct)} buffer) over ${input.loanTermYears} yrs`,
        },
        {
          heading: 'DTI limit',

          value: (r) => formatCurrency(r.dtiLimit),
          applied: (r) => r.limitApplied === 'dti',
          note: (r) =>
            `${r.rules.maxDebtToIncome}× ${formatCurrency(input.grossAnnualIncome)} − ${formatCurrency(input.existingLoanBalances)} debts`,
        },
        {
          heading: 'Maximum borrowing',

          value: (r) => formatCurrency(r.maxBorrowing),
          kind: 'final',
          note: () => 'Lower limit, rounded down to $1,000',
        },
      ],
    },
    {
      section: '6 · Repayment',
      rows: [
        {
          heading: 'Monthly repayment',

          value: (r) => formatCurrencyCents(r.monthlyRepayment),
          note: (r) => `At ${formatPercent(r.rules.interestRatePct)}, no buffer`,
        },
      ],
    },
  ];
}

export function BreakdownTable({
  input,
  results,
}: {
  input: ClientInput;
  results: LenderResult[];
}) {
  const [shown, setShown] = useState(0);
  /** Hides every lender column except the chosen one, on phones only. */
  const hiddenOnPhone = (i: number) => i !== shown && styles.otherLender;

  return (
    <div className={styles.container}>
      <div className={styles.picker} role="group" aria-label="Lender to show">
        {results.map((r, i) => (
          <button
            key={r.lenderId}
            type="button"
            aria-pressed={i === shown}
            onClick={() => setShown(i)}
            className={cn(styles.pick, i === shown && styles.pickActive)}
          >
            {r.lenderName}
          </button>
        ))}
      </div>
      <div className={styles.wrapper}>
        <table className={styles.table}>
          <caption className={styles.visuallyHidden}>
            How each lender&apos;s maximum is calculated
          </caption>
          <thead>
            <tr className={styles.headRow}>
              <th scope="col" className={styles.stepHead}>
                Step
              </th>
              {results.map((r, i) => (
                <th
                  key={r.lenderId}
                  scope="col"
                  className={cn(styles.lenderHead, hiddenOnPhone(i))}
                >
                  {r.lenderName}
                </th>
              ))}
            </tr>
          </thead>
          {rows(input).map((group) => (
            <tbody key={group.section}>
              <tr>
                <th colSpan={results.length + 1} scope="colgroup" className={styles.sectionHead}>
                  {group.section}
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr
                  key={row.heading}
                  className={cn(styles.row, row.kind === 'final' && styles.rowFinal)}
                >
                  <th
                    scope="row"
                    className={cn(
                      styles.rowHead,
                      row.kind && styles.rowHeadTotal,
                      row.kind === 'final' && styles.rowHeadFinal,
                    )}
                  >
                    {row.heading}
                  </th>
                  {results.map((r, i) => {
                    const applied = row.applied?.(r) && !r.negativeSurplus;
                    return (
                      <td
                        key={r.lenderId}
                        className={cn(
                          styles.cell,
                          row.kind && styles.cellTotal,
                          row.kind === 'final' && styles.cellFinal,
                          applied && styles.cellApplied,
                          hiddenOnPhone(i),
                        )}
                      >
                        {row.value(r)}
                        {applied && <span className={styles.appliedTag}>applied</span>}
                        {row.note?.(r) && <span className={styles.note}>{row.note(r)}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
