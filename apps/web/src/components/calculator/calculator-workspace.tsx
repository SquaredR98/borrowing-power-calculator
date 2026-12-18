'use client';

import { useState } from 'react';
import type { BorrowingComparison, ClientInput, FieldError } from '@bp/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, ApiError } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { ClientForm } from './client-form';

/**
 * The calculator screen: form on the left, results on the right
 * (stacked on mobile). Owns the current result and any request error.
 */
export function CalculatorWorkspace() {
  const [comparison, setComparison] = useState<BorrowingComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function calculate(input: ClientInput): Promise<FieldError[] | void> {
    setSubmitting(true);
    setError(null);
    try {
      setComparison(await api.calculate(input));
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0) return e.fieldErrors;
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
      <Card>
        <CardHeader>
          <CardTitle>Client details</CardTitle>
        </CardHeader>
        <CardContent>
          <ClientForm onSubmit={calculate} submitting={submitting} />
        </CardContent>
      </Card>

      <section aria-live="polite" className="grid gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {comparison ? (
          // Temporary list; replaced by the full comparison view in the next milestone.
          <ul className="grid gap-2">
            {comparison.results.map((r) => (
              <li key={r.lenderId} className="rounded-lg border p-3 text-sm">
                {r.lenderName}: {formatCurrency(r.maxBorrowing)} ({r.limitApplied})
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            Enter the client&apos;s details to compare lenders.
          </p>
        )}
      </section>
    </div>
  );
}
