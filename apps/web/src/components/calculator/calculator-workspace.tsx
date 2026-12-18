'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { BorrowingComparison, ClientInput, FieldError } from '@bp/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ResultsPanel } from '@/components/results/results-panel';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ClientForm } from './client-form';

/** Which step a phone shows. Desktop always shows both side by side. */
type MobileStep = 'form' | 'results';

interface Calculation {
  input: ClientInput;
  comparison: BorrowingComparison;
}

/**
 * The calculator screen.
 *  - Desktop (lg+): form as a fixed sidebar (1/3), results scroll on the right (2/3).
 *  - Mobile: two steps. Step 1 is the form with a pinned Calculate bar;
 *    step 2 shows results with a way back. The form stays mounted (only hidden),
 *    so going back keeps everything the broker typed.
 */
export function CalculatorWorkspace() {
  const [calculation, setCalculation] = useState<Calculation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<MobileStep>('form');

  async function calculate(input: ClientInput): Promise<FieldError[] | void> {
    setSubmitting(true);
    setError(null);
    try {
      const comparison = await api.calculate(input);
      setCalculation({ input, comparison });
      setStep('results');
      window.scrollTo({ top: 0 });
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0) return e.fieldErrors;
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:h-dvh lg:grid-cols-[minmax(22rem,1fr)_2fr]">
      <aside
        className={cn(
          'flex flex-col bg-background lg:h-dvh lg:border-r',
          step === 'results' && 'max-lg:hidden',
        )}
      >
        <header className="border-b px-4 py-4 sm:px-6">
          <p className="text-xs text-muted-foreground lg:hidden">Step 1 of 2</p>
          <h1 className="font-semibold tracking-tight">Borrowing power</h1>
          <p className="text-xs text-muted-foreground">Enter the client&apos;s details to compare lenders.</p>
        </header>
        {error && (
          <Alert variant="destructive" className="mx-4 mt-4 w-auto sm:mx-6 lg:hidden">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <ClientForm onSubmit={calculate} submitting={submitting} className="flex-1 lg:min-h-0" />
      </aside>

      <main
        aria-live="polite"
        className={cn('lg:h-dvh lg:overflow-y-auto', step === 'form' && 'max-lg:hidden')}
      >
        <div className="sticky top-0 z-20 flex items-center gap-2 border-b bg-background px-2 py-2 lg:hidden">
          <Button variant="ghost" onClick={() => setStep('form')}>
            <ArrowLeft aria-hidden /> Edit details
          </Button>
          <span className="ml-auto pr-2 text-xs text-muted-foreground">Step 2 of 2</span>
        </div>

        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {error && (
            <Alert variant="destructive" className="mb-6 max-lg:hidden">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {calculation ? (
            <ResultsPanel
              comparison={calculation.comparison}
              input={calculation.input}
              stale={submitting}
            />
          ) : (
            <div className="grid min-h-[60dvh] place-items-center border border-dashed p-8 text-center">
              <div className="max-w-sm">
                <p className="font-medium">No results yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Fill in the client&apos;s details and press Calculate, or load the example to see how
                  the three lenders compare.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
