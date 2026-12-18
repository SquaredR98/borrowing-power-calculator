'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, type DefaultValues, type FieldPath } from 'react-hook-form';
import {
  ClientInputSchema,
  type ClientInput,
  type ClientInputDraft,
  type FieldError,
} from '@bp/shared';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { NumberField } from './number-field';

/** Form state is the schema input; blank numeric fields stay undefined until filled in. */
type FormValues = ClientInputDraft;

const EMPTY: DefaultValues<FormValues> = {
  applicantType: 'single',
  dependants: 0,
  netMonthlyIncome: undefined,
  grossAnnualIncome: undefined,
  rentalMonthlyIncome: 0,
  declaredMonthlyExpenses: undefined,
  existingMonthlyRepayments: 0,
  existingLoanBalances: 0,
  creditCardLimits: 0,
  loanTermYears: 30,
};

/** The worked example from the brief (reference case 2), for a quick demo. */
export const EXAMPLE_CLIENT: ClientInput = {
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12_800,
  grossAnnualIncome: 160_000,
  rentalMonthlyIncome: 2400,
  declaredMonthlyExpenses: 4500,
  existingMonthlyRepayments: 650,
  existingLoanBalances: 25_000,
  creditCardLimits: 15_000,
  loanTermYears: 30,
};

/** Every numeric field, grouped the way a broker thinks about a client. */
const SECTIONS: {
  title: string;
  fields: {
    name: Exclude<keyof ClientInput, 'applicantType'>;
    label: string;
    unit?: string;
    money?: boolean;
    hint?: string;
  }[];
}[] = [
  {
    title: 'Income',
    fields: [
      { name: 'netMonthlyIncome', label: 'Net income (after tax)', unit: '/ month', money: true, hint: 'All applicants combined' },
      { name: 'grossAnnualIncome', label: 'Gross income (before tax)', unit: '/ year', money: true, hint: 'All applicants combined' },
      { name: 'rentalMonthlyIncome', label: 'Rental income', unit: '/ month', money: true, hint: 'From investment properties' },
    ],
  },
  {
    title: 'Expenses and debts',
    fields: [
      { name: 'declaredMonthlyExpenses', label: 'Declared living expenses', unit: '/ month', money: true },
      { name: 'existingMonthlyRepayments', label: 'Existing loan repayments', unit: '/ month', money: true, hint: 'Car, personal and other home loans' },
      { name: 'existingLoanBalances', label: 'Existing loan balances', unit: 'total', money: true },
      { name: 'creditCardLimits', label: 'Credit card limits', unit: 'total', money: true, hint: 'The limits, not the amount owed' },
    ],
  },
  {
    title: 'New loan',
    fields: [{ name: 'loanTermYears', label: 'Loan term', unit: 'years' }],
  },
];

interface ClientFormProps {
  onSubmit: (input: ClientInput) => Promise<FieldError[] | void>;
  submitting: boolean;
}

export function ClientForm({ onSubmit, submitting }: ClientFormProps) {
  const form = useForm<FormValues, unknown, ClientInput>({
    // The same zod schema the API uses, so browser and server agree on what's valid.
    resolver: zodResolver(ClientInputSchema),
    defaultValues: EMPTY,
    mode: 'onTouched',
  });

  async function submit(input: ClientInput) {
    const serverErrors = await onSubmit(input);
    // The API re-validates; show anything it rejects next to the right field.
    for (const { path, message } of serverErrors ?? []) {
      form.setError((path || 'root') as FieldPath<FormValues>, { message });
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="grid gap-6">
      <fieldset className="grid gap-4">
        <legend className="mb-3 text-sm font-semibold">Household</legend>
        <Controller
          control={form.control}
          name="applicantType"
          render={({ field }) => (
            <div className="grid gap-1.5">
              <Label id="applicant-type-label">Applicants</Label>
              <RadioGroup
                aria-labelledby="applicant-type-label"
                value={field.value}
                onValueChange={(v) => field.onChange(v)}
                className="grid grid-cols-2 gap-2"
              >
                {(['single', 'couple'] as const).map((type) => (
                  <Label
                    key={type}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal capitalize has-data-checked:border-primary has-data-checked:bg-primary/5"
                  >
                    <RadioGroupItem value={type} />
                    {type}
                  </Label>
                ))}
              </RadioGroup>
            </div>
          )}
        />
        <Controller
          control={form.control}
          name="dependants"
          render={({ field, fieldState }) => (
            <NumberField
              label="Dependants"
              integer
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
      </fieldset>

      {SECTIONS.map((section) => (
        <fieldset key={section.title} className="grid gap-4">
          <legend className="mb-3 text-sm font-semibold">{section.title}</legend>
          {section.fields.map((f) => (
            <Controller
              key={f.name}
              control={form.control}
              name={f.name}
              render={({ field, fieldState }) => (
                <NumberField
                  label={f.label}
                  unit={f.unit}
                  prefix={f.money ? '$' : undefined}
                  hint={f.hint}
                  integer={!f.money}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={fieldState.error?.message}
                />
              )}
            />
          ))}
        </fieldset>
      ))}

      {form.formState.errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {form.formState.errors.root.message}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={submitting} className="flex-1">
          {submitting ? 'Calculating…' : 'Calculate borrowing power'}
        </Button>
        <Button type="button" variant="outline" onClick={() => form.reset(EXAMPLE_CLIENT)}>
          Load example
        </Button>
        <Button type="button" variant="ghost" onClick={() => form.reset(EMPTY)}>
          Clear
        </Button>
      </div>
    </form>
  );
}
