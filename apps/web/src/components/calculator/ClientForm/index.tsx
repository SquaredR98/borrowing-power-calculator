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
import { cn } from '@/lib/utils';

import { NumberField } from '../NumberField';
import styles from './styles.module.css';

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

type NumericField = Exclude<keyof ClientInput, 'applicantType' | 'dependants'>;

/**
 * Every numeric field, grouped the way a broker thinks about a client.
 * To add an input: add it to the shared schema, then add one line here.
 */
const SECTIONS: {
  title: string;
  fields: {
    name: NumericField;
    label: string;
    unit: string;
    money: boolean;
    hint?: string;
    wide?: boolean;
  }[];
}[] = [
  {
    title: 'Income',
    fields: [
      {
        name: 'netMonthlyIncome',
        label: 'Net income',
        unit: '/ mo',
        money: true,
        hint: 'After tax, all applicants',
      },
      {
        name: 'grossAnnualIncome',
        label: 'Gross income',
        unit: '/ yr',
        money: true,
        hint: 'Before tax, all applicants',
      },
      {
        name: 'rentalMonthlyIncome',
        label: 'Rental income',
        unit: '/ mo',
        money: true,
        hint: 'From investment properties',
      },
    ],
  },
  {
    title: 'Expenses and debts',
    fields: [
      {
        name: 'declaredMonthlyExpenses',
        label: 'Living expenses',
        unit: '/ mo',
        money: true,
        hint: 'As declared by the client',
      },
      {
        name: 'existingMonthlyRepayments',
        label: 'Loan repayments',
        unit: '/ mo',
        money: true,
        hint: 'Car, personal, other home loans',
      },
      {
        name: 'existingLoanBalances',
        label: 'Loan balances',
        unit: 'total',
        money: true,
        hint: 'Owed on those loans',
      },
      {
        name: 'creditCardLimits',
        label: 'Credit card limits',
        unit: 'total',
        money: true,
        hint: 'Limits, not balances',
      },
    ],
  },
  {
    title: 'New loan',
    fields: [{ name: 'loanTermYears', label: 'Loan term', unit: 'years', money: false }],
  },
];

interface ClientFormProps {
  onSubmit: (input: ClientInput) => Promise<FieldError[] | void>;
  submitting: boolean;
  /** Values to start from (an opened scenario). Change the component key to load new ones. */
  initialValues?: ClientInput;
  className?: string;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className={styles.section}>
      <legend className={styles.legend}>{title}</legend>
      {children}
    </fieldset>
  );
}

/**
 * The client details form. Layout:
 *  - fields scroll; the action bar stays pinned to the bottom (sidebar on desktop, viewport on mobile);
 *  - fields go two-up when the *form's own width* allows (container query), not the screen's.
 */
export function ClientForm({ onSubmit, submitting, initialValues, className }: ClientFormProps) {
  const form = useForm<FormValues, unknown, ClientInput>({
    // The same zod schema the API uses, so browser and server agree on what's valid.
    resolver: zodResolver(ClientInputSchema),
    defaultValues: initialValues ?? EMPTY,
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
    <form
      onSubmit={form.handleSubmit(submit)}
      noValidate
      aria-label="Client details"
      className={cn(styles.form, className)}
    >
      <div className={styles.fields}>
        <Section title="Household">
          <Controller
            control={form.control}
            name="applicantType"
            render={({ field }) => (
              <div className={styles.applicants}>
                <Label id="applicant-type-label">Applicants</Label>
                <RadioGroup
                  aria-labelledby="applicant-type-label"
                  value={field.value}
                  onValueChange={(v) => field.onChange(v)}
                  className={styles.toggle}
                >
                  {(['single', 'couple'] as const).map((type) => (
                    <Label key={type} className={styles.toggleOption}>
                      <RadioGroupItem value={type} className={styles.visuallyHidden} />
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
        </Section>

        {SECTIONS.map((section) => (
          <Section key={section.title} title={section.title}>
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
          </Section>
        ))}

        {form.formState.errors.root && (
          <p role="alert" className={styles.rootError}>
            {form.formState.errors.root.message}
          </p>
        )}
      </div>

      {/* Pinned action bar: bottom of the sidebar on desktop, bottom of the screen on mobile. */}
      <div className={styles.actions}>
        <Button type="submit" size="lg" disabled={submitting} className={styles.primaryAction}>
          {submitting ? 'Calculating…' : 'Calculate'}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => form.reset(EXAMPLE_CLIENT)}
        >
          Example
        </Button>
        <Button type="button" size="lg" variant="ghost" onClick={() => form.reset(EMPTY)}>
          Clear
        </Button>
      </div>
    </form>
  );
}
