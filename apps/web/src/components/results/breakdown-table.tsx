import type { ClientInput, LenderResult } from '@bp/shared';

import { formatCurrency, formatCurrencyCents, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Side-by-side breakdown that follows the brief's steps, so a broker can see
 * exactly where lenders diverge. Every number comes from the API; this
 * component only lays them out.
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
  return (
    <div className="overflow-x-auto border">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <caption className="sr-only">How each lender&apos;s maximum is calculated</caption>
        <thead>
          <tr className="border-b bg-muted">
            <th scope="col" className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">
              Step
            </th>
            {results.map((r) => (
              <th key={r.lenderId} scope="col" className="px-3 py-2 text-right font-medium">
                {r.lenderName}
              </th>
            ))}
          </tr>
        </thead>
        {rows(input).map((group) => (
          <tbody key={group.section}>
            <tr>
              <th
                colSpan={results.length + 1}
                scope="colgroup"
                className="border-b bg-background px-3 pt-4 pb-1.5 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase"
              >
                {group.section}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr
                key={row.heading}
                className={cn('border-b last:border-b-0', row.kind === 'final' && 'bg-muted/40')}
              >
                <th
                  scope="row"
                  className={cn(
                    'sticky left-0 z-10 min-w-36 bg-background px-3 py-2 text-left font-normal text-muted-foreground md:min-w-48',
                    row.kind && 'font-medium text-foreground',
                    row.kind === 'final' && 'bg-muted',
                  )}
                >
                  {row.heading}
                </th>
                {results.map((r) => {
                  const applied = row.applied?.(r) && !r.negativeSurplus;
                  return (
                    <td
                      key={r.lenderId}
                      className={cn(
                        'px-3 py-2 text-right align-top tabular-nums',
                        row.kind && 'font-medium',
                        row.kind === 'final' && 'font-semibold',
                        applied && 'bg-foreground/[0.06] font-semibold',
                      )}
                    >
                      {row.value(r)}
                      {applied && (
                        <span className="ml-1.5 text-[10px] tracking-wide uppercase">applied</span>
                      )}
                      {row.note?.(r) && (
                        <span className="block text-[11px] leading-tight font-normal text-muted-foreground">
                          {row.note(r)}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
