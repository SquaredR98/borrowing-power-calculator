'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, type DefaultValues, type FieldPath } from 'react-hook-form';
import type { z } from 'zod';

import { LenderCreateSchema, type AdminLender } from '@bp/shared';

import { NumberField } from '@/components/calculator/NumberField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';

import styles from './styles.module.css';

type FormValues = z.input<typeof LenderCreateSchema>;
export type LenderFormOutput = z.output<typeof LenderCreateSchema>;

type RuleName = Exclude<keyof FormValues, 'id' | 'name' | 'isActive' | 'sortOrder'>;

/** The eight rules from the brief, labelled the way the brief describes them. */
const RULES: { name: RuleName; label: string; prefix?: string; unit: string; hint: string }[] = [
  {
    name: 'interestRatePct',
    label: 'Interest rate',
    unit: '%',
    hint: 'Used for the repayment shown',
  },
  {
    name: 'assessmentBufferPct',
    label: 'Assessment buffer',
    unit: '%',
    hint: 'Added to the rate to test affordability',
  },
  {
    name: 'rentalIncomeSharePct',
    label: 'Rental income share',
    unit: '%',
    hint: 'Share of rent the lender counts',
  },
  {
    name: 'creditCardCommitmentPct',
    label: 'Credit card loading',
    unit: '% / month',
    hint: 'Monthly commitment per $ of card limit',
  },
  {
    name: 'minLivingExpensesSingle',
    label: 'Minimum for a single',
    prefix: '$',
    unit: '/ month',
    hint: 'Living-expense floor',
  },
  {
    name: 'minLivingExpensesCouple',
    label: 'Minimum for a couple',
    prefix: '$',
    unit: '/ month',
    hint: 'Living-expense floor',
  },
  {
    name: 'minLivingExpensesPerDependant',
    label: 'Minimum per dependant',
    prefix: '$',
    unit: '/ month',
    hint: 'Added for each dependant',
  },
  {
    name: 'maxDebtToIncome',
    label: 'Maximum DTI',
    unit: '× income',
    hint: 'Times gross annual income',
  },
];

const EMPTY: DefaultValues<FormValues> = { id: '', name: '', isActive: true, sortOrder: 0 };

function toFormValues({ updatedAt, ...lender }: AdminLender): FormValues {
  return lender;
}

interface LenderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The lender being edited, or null to add a new one. */
  lender: AdminLender | null;
  /** Saves; throws ApiError on failure (field errors are shown under their field). */
  onSave: (values: LenderFormOutput) => Promise<void>;
}

/** Add a lender or edit one's rules. Validated with the same schema the API uses. */
export function LenderFormDialog({ open, onOpenChange, lender, onSave }: LenderFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        {/* Keyed so the form starts fresh for each lender. */}
        {open && <LenderForm key={lender?.id ?? 'new'} lender={lender} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  );
}

function LenderForm({ lender, onSave }: Pick<LenderFormDialogProps, 'lender' | 'onSave'>) {
  const editing = lender !== null;
  const form = useForm<FormValues, unknown, LenderFormOutput>({
    resolver: zodResolver(LenderCreateSchema),
    defaultValues: lender ? toFormValues(lender) : EMPTY,
    mode: 'onTouched',
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSave(values);
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0) {
        for (const { path, message } of e.fieldErrors) {
          form.setError((path || 'root') as FieldPath<FormValues>, { message });
        }
      } else {
        form.setError('root', {
          message: e instanceof ApiError ? e.message : 'Could not save. Please try again.',
        });
      }
    }
  });

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className={styles.form}>
      <DialogHeader>
        <DialogTitle>{editing ? `Edit ${lender.name}` : 'Add a lender'}</DialogTitle>
        <DialogDescription>
          Percentages are written as the brief writes them: 6.09 means 6.09%. Changes apply to the
          next calculation; saved scenarios keep their results until they are recalculated.
        </DialogDescription>
      </DialogHeader>

      <div className={styles.fields}>
        <div className={styles.field}>
          <Label htmlFor="lender-name">Name</Label>
          <Input
            id="lender-name"
            autoFocus
            maxLength={60}
            placeholder="e.g. Lender D"
            aria-invalid={errors.name ? true : undefined}
            {...form.register('name')}
          />
          {errors.name && (
            <p role="alert" className={styles.error}>
              {errors.name.message}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <Label htmlFor="lender-id">Id</Label>
          <Input
            id="lender-id"
            readOnly={editing}
            maxLength={40}
            spellCheck={false}
            placeholder="e.g. lender-d"
            className={styles.mono}
            aria-invalid={errors.id ? true : undefined}
            aria-describedby="lender-id-hint"
            {...form.register('id')}
          />
          {errors.id ? (
            <p role="alert" className={styles.error}>
              {errors.id.message}
            </p>
          ) : (
            <p id="lender-id-hint" className={styles.hint}>
              {editing
                ? 'Permanent: it identifies the lender in saved results.'
                : 'Permanent once saved.'}
            </p>
          )}
        </div>

        {RULES.map((r) => (
          <Controller
            key={r.name}
            control={form.control}
            name={r.name}
            render={({ field, fieldState }) => (
              <NumberField
                label={r.label}
                prefix={r.prefix}
                unit={r.unit}
                hint={r.hint}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
        ))}

        <Controller
          control={form.control}
          name="sortOrder"
          render={({ field, fieldState }) => (
            <NumberField
              label="Display order"
              hint="Lower shows first"
              integer
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={field.value ?? true}
                onChange={(e) => field.onChange(e.target.checked)}
                onBlur={field.onBlur}
                className={styles.checkboxInput}
              />
              <span>
                <span className={styles.checkboxLabel}>Use in calculations</span>
                <span className={styles.hint}>
                  Untick to retire the lender. Nothing is deleted.
                </span>
              </span>
            </label>
          )}
        />
      </div>

      {errors.root && (
        <p role="alert" className={styles.rootError}>
          {errors.root.message}
        </p>
      )}

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : editing ? 'Save changes' : 'Add lender'}
        </Button>
      </DialogFooter>
    </form>
  );
}
