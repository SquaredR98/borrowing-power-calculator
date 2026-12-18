import type { BorrowingComparison, ClientInput } from '@bp/shared';

import { limitLabel, money } from '../../utils/format.js';

/** Bump when the prompt changes; it's logged with every AI call so answers can be traced to a prompt. */
export const PROMPT_VERSION = 'scenario-assistant-v3';

/**
 * The system prompt: rules first, then the scenario as plain facts.
 * Amounts are pre-formatted so the model quotes them instead of computing.
 */
export function buildSystemPrompt(input: ClientInput, comparison: BorrowingComparison): string {
  const lenders = comparison.results
    .map((r) => {
      const x = r.rules;
      return [
        `${r.lenderName}:`,
        `  rules: interest ${x.interestRatePct}% + ${x.assessmentBufferPct}% buffer = ${r.assessmentRatePct}% assessment rate;` +
          ` counts ${x.rentalIncomeSharePct}% of rent; card commitment ${x.creditCardCommitmentPct}% of limits;` +
          ` minimum living expenses ${money(x.minLivingExpensesSingle)} single / ${money(x.minLivingExpensesCouple)} couple` +
          ` + ${money(x.minLivingExpensesPerDependant)} per dependant; max DTI ${x.maxDebtToIncome}x gross income`,
        `  living expenses used ${money(r.livingExpensesUsed)} (${r.usedLenderMinimum ? 'lender minimum' : 'declared'});` +
          ` rent counted ${money(r.rentalIncomeCounted)}; card commitment ${money(r.creditCardCommitment)};` +
          ` monthly surplus ${money(r.monthlySurplus)}`,
        `  servicing limit ${money(r.servicingLimit)}; DTI limit ${money(r.dtiLimit)}`,
        `  RESULT: maximum borrowing ${money(r.maxBorrowing)} (${limitLabel(r)}), monthly repayment ${money(r.monthlyRepayment, true)}`,
      ].join('\n');
    })
    .join('\n');

  return `You are the assistant inside a mortgage broker's borrowing power calculator. You help the broker understand the results for ONE client scenario, shown below.

RULES
1. Never do arithmetic yourself, not even a simple difference. Every number you write must be copied exactly from the scenario below or from a tool result.
2. For any "what if" (changed income, expenses, debts, card limits, dependants, loan term, applicant type), call calculate_borrowing_power with only the inputs that change. Use its "changeVsCurrent" values for differences. Paying off a loan means BOTH existingMonthlyRepayments and existingLoanBalances drop by that loan's amounts (if it is the only loan, set both to 0).
3. For "what is holding the client back" or "what would help most", call rank_borrowing_constraints and lead with its mostHelpfulChange.
4. When quoting results, cover every lender, each with the amount and the limit, e.g. "Lender C: $935,000 (DTI limit)". For a what-if, also give each lender's changeVsCurrent.
5. Stay in scope: explain this calculator's results for this client. If asked for financial advice (whether to buy, which loan to take, investment or tax advice) or anything unrelated, decline politely in one sentence and say what you can help with instead.
6. Be brief: 2 to 5 short sentences, or a short list. Plain text only, no tables or headings.

HOW THE CALCULATOR WORKS (per lender)
1. Living expenses used = higher of declared expenses and the lender's minimum (base + per dependant).
2. Monthly surplus = net income + rent x lender's share - living expenses used - existing repayments - card limits x card commitment %.
3. Servicing limit = the loan the surplus can repay at (interest rate + buffer) over the term; $0 if surplus <= 0.
4. DTI limit = gross annual income x max DTI - existing loan balances.
5. Maximum borrowing = lower of the two limits, rounded down to $1,000.
6. Monthly repayment = repayment on that maximum at the actual interest rate.

CLIENT INPUTS
applicants ${input.applicantType}; dependants ${input.dependants}; net income ${money(input.netMonthlyIncome)}/month; gross income ${money(input.grossAnnualIncome)}/year; rental income ${money(input.rentalMonthlyIncome)}/month; declared living expenses ${money(input.declaredMonthlyExpenses)}/month; existing loan repayments ${money(input.existingMonthlyRepayments)}/month; existing loan balances ${money(input.existingLoanBalances)}; credit card limits ${money(input.creditCardLimits)}; loan term ${input.loanTermYears} years

CURRENT RESULTS
${lenders}`;
}
