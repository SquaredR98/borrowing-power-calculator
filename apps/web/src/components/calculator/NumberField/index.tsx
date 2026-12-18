'use client';

import { useId, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

import styles from './styles.module.css';

interface NumberFieldProps {
  label: string;
  /** Short unit shown after the input, e.g. "/ month". */
  unit?: string;
  /** Shown before the input, e.g. "$". */
  prefix?: string;
  hint?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  onBlur: () => void;
  error?: string;
  /** Whole numbers only (dependants, loan term). */
  integer?: boolean;
  placeholder?: string;
}

/** "12,800" / "$12,800" / " 12800 " → 12800. Blank → undefined. Junk → NaN (the schema reports it). */
export function parseNumber(text: string): number | undefined {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (cleaned === '') return undefined;
  return Number(cleaned);
}

/**
 * A numeric input that shows "12,800". While the broker types, their text is
 * left exactly as typed (so the cursor never jumps); it's re-formatted on blur.
 * The form only ever sees a number (or undefined when blank).
 */
export function NumberField({
  label,
  unit,
  prefix,
  hint,
  value,
  onChange,
  onBlur,
  error,
  integer,
  placeholder,
}: NumberFieldProps) {
  const id = useId();
  const [editingText, setEditingText] = useState<string | null>(null);

  const displayed =
    editingText ?? (value === undefined || Number.isNaN(value) ? '' : formatNumber(value));

  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');

  return (
    <div className={styles.field}>
      <Label htmlFor={id}>{label}</Label>
      <div className={styles.control}>
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <Input
          id={id}
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          placeholder={placeholder}
          value={displayed}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(styles.input, prefix && styles.withPrefix, unit && styles.withUnit)}
          // Keep the exact text on focus: changing it here would drop the browser's
          // select-all, so typing would append to the old value instead of replacing it.
          onFocus={() => setEditingText(displayed)}
          onChange={(e) => {
            setEditingText(e.target.value);
            onChange(parseNumber(e.target.value));
          }}
          onBlur={() => {
            setEditingText(null);
            onBlur();
          }}
        />
        {unit && <span className={styles.unit}>{unit}</span>}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
