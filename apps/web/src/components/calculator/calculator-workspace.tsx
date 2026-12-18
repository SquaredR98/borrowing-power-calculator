'use client';

import { ArrowLeft, FolderOpen, MessageSquare, Plus, Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import type { BorrowingComparison, ClientInput, FieldError, Scenario } from '@bp/shared';

import { ChatPanel } from '@/components/assistant/chat-panel';
import { ResultsPanel } from '@/components/results/results-panel';
import { SaveScenarioDialog, type SaveMode } from '@/components/scenarios/save-scenario-dialog';
import { ScenariosSheet } from '@/components/scenarios/scenarios-sheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/use-media-query';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

import { ClientForm } from './client-form';

/** Which step a phone shows. Desktop always shows both side by side. */
type MobileStep = 'form' | 'results';

interface Calculation {
  input: ClientInput;
  comparison: BorrowingComparison;
  /** True when these are the results stored with a scenario, not a fresh calculation. */
  fromSaved: boolean;
}

/** The scenario currently open, as last saved. */
interface OpenScenario {
  id: string;
  name: string;
  savedInput: ClientInput;
  updatedAt: string;
}

/** Inputs are plain JSON, so a stable stringify is enough to compare them. */
const sameInput = (a: ClientInput, b: ClientInput) =>
  JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort());

/** Keep ?scenario=<id> in the address bar so a scenario can be bookmarked or reloaded. */
function setScenarioInUrl(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('scenario', id);
  else url.searchParams.delete('scenario');
  window.history.replaceState(null, '', url);
}

/**
 * The calculator screen.
 *  - Desktop (lg+): form as a fixed sidebar (1/3), results scroll on the right (2/3).
 *  - Mobile: two steps. Step 1 is the form with a pinned Calculate bar;
 *    step 2 shows results with a way back. The form stays mounted (only hidden),
 *    so going back keeps everything the broker typed.
 *  - Saved scenarios: open from the sheet, edit in the form, recalculate, save.
 */
export function CalculatorWorkspace() {
  const [calculation, setCalculation] = useState<Calculation | null>(null);
  const [scenario, setScenario] = useState<OpenScenario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<MobileStep>('form');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  /** Assistant panel: docked beside the results on wide screens (≥1536px), a slide-over sheet below that. */
  const [chatOpen, setChatOpen] = useState(false);
  /** The broker's own Anthropic key: memory only, never persisted (DECISIONS D27). */
  const [anthropicKey, setAnthropicKey] = useState<string | null>(null);
  // Docked only where results keep enough width beside it; otherwise it slides over.
  const isDesktop = useMediaQuery('(min-width: 1536px)');
  /** Changing `key` remounts the form, loading `values` (an opened scenario) or blanks. */
  const [formSeed, setFormSeed] = useState<{ key: number; values?: ClientInput }>({ key: 0 });

  const showScenario = useCallback((s: Scenario, fromSaved: boolean) => {
    setScenario({ id: s.id, name: s.name, savedInput: s.input, updatedAt: s.updatedAt });
    setCalculation({ input: s.input, comparison: s.comparison, fromSaved });
    setScenarioInUrl(s.id);
  }, []);

  /** Fetches a scenario and loads it into the form and results. All state updates happen after the fetch. */
  const openScenario = useCallback(
    (id: string) =>
      api.getScenario(id).then(
        (s) => {
          setError(null);
          showScenario(s, true);
          setFormSeed((seed) => ({ key: seed.key + 1, values: s.input }));
          setStep('results');
          setSheetOpen(false);
        },
        (e: unknown) => {
          setScenarioInUrl(null);
          // 400 = malformed id in the link, 404 = deleted: same thing to a broker.
          const missing = e instanceof ApiError && (e.status === 400 || e.status === 404);
          setError(
            missing
              ? 'That scenario no longer exists, or the link is incomplete.'
              : e instanceof Error
                ? e.message
                : 'Could not open the scenario.',
          );
        },
      ),
    [showScenario],
  );

  // Reopen the scenario in the address bar, if any (e.g. after a page reload).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('scenario');
    if (id) void openScenario(id);
  }, [openScenario]);

  function newClient() {
    setScenario(null);
    setCalculation(null);
    setError(null);
    setFormSeed((seed) => ({ key: seed.key + 1 }));
    setStep('form');
    setScenarioInUrl(null);
  }

  async function calculate(input: ClientInput): Promise<FieldError[] | void> {
    setSubmitting(true);
    setError(null);
    try {
      const comparison = await api.calculate(input);
      setCalculation({ input, comparison, fromSaved: false });
      setStep('results');
      window.scrollTo({ top: 0 });
      // Wide screens have room to show the assistant straight away.
      if (window.matchMedia('(min-width: 1536px)').matches) setChatOpen(true);
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0) return e.fieldErrors;
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  /** Saves the inputs behind the results on screen. Returns an error message, or nothing on success. */
  async function save(name: string, mode: SaveMode): Promise<string | void> {
    if (!calculation) return 'Calculate first, then save.';
    const body = { name, input: calculation.input };
    try {
      const saved =
        mode === 'update' && scenario
          ? await api.updateScenario(scenario.id, body)
          : await api.createScenario(body);
      showScenario(saved, false);
      setSaveOpen(false);
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0)
        return e.fieldErrors.map((f) => f.message).join('. ');
      return e instanceof Error ? e.message : 'Could not save the scenario.';
    }
  }

  function onDeleted(id: string) {
    // The results stay on screen, now as an unsaved calculation.
    if (scenario?.id === id) {
      setScenario(null);
      setScenarioInUrl(null);
    }
  }

  /** A new conversation whenever the scenario on screen changes. */
  const chatKey = calculation ? JSON.stringify(calculation.input) : 'none';

  const unsavedChanges = !!(
    scenario &&
    calculation &&
    !sameInput(calculation.input, scenario.savedInput)
  );

  return (
    <div className="min-h-dvh lg:grid lg:h-dvh lg:grid-cols-[minmax(22rem,1fr)_2fr]">
      <aside
        className={cn(
          'flex flex-col bg-background lg:h-dvh lg:border-r',
          step === 'results' && 'max-lg:hidden',
        )}
      >
        <header className="flex items-start gap-2 border-b px-4 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground lg:hidden">Step 1 of 2</p>
            <h1 className="font-semibold tracking-tight">Borrowing power</h1>
            <p className="truncate text-xs text-muted-foreground">
              {scenario
                ? `Editing: ${scenario.name}`
                : 'Enter the client’s details to compare lenders.'}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setSheetOpen(true)}>
            <FolderOpen aria-hidden /> Scenarios
          </Button>
          <Button variant="ghost" size="sm" onClick={newClient} aria-label="New client">
            <Plus aria-hidden /> New
          </Button>
        </header>
        {error && (
          <Alert variant="destructive" className="mx-4 mt-4 w-auto sm:mx-6 lg:hidden">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <ClientForm
          key={formSeed.key}
          initialValues={formSeed.values}
          onSubmit={calculate}
          submitting={submitting}
          className="flex-1 lg:min-h-0"
        />
      </aside>

      <main className={cn('lg:flex lg:h-dvh lg:min-w-0', step === 'form' && 'max-lg:hidden')}>
        <div aria-live="polite" className="min-w-0 flex-1 lg:overflow-y-auto">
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

            {calculation && (
              <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-b pb-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{scenario?.name ?? 'Unsaved calculation'}</p>
                  <p className="text-xs text-muted-foreground">
                    {!scenario && 'Save it to come back to this client later.'}
                    {scenario &&
                      unsavedChanges &&
                      'Recalculated with changed details. Not saved yet.'}
                    {scenario &&
                      !unsavedChanges &&
                      calculation.fromSaved &&
                      `Results as saved on ${formatDateTime(scenario.updatedAt)}. Press Calculate to recalculate with current lender rules.`}
                    {scenario &&
                      !unsavedChanges &&
                      !calculation.fromSaved &&
                      `Saved ${formatDateTime(scenario.updatedAt)}`}
                  </p>
                </div>
                <Button
                  variant={chatOpen ? 'secondary' : 'outline'}
                  onClick={() => setChatOpen((v) => !v)}
                  aria-pressed={chatOpen}
                >
                  <MessageSquare aria-hidden /> Ask about this scenario
                </Button>
                <Button
                  variant={!scenario || unsavedChanges ? 'default' : 'outline'}
                  onClick={() => setSaveOpen(true)}
                >
                  <Save aria-hidden /> {scenario ? 'Save…' : 'Save scenario'}
                </Button>
              </div>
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
                    Fill in the client&apos;s details and press Calculate, load the example, or open
                    a saved scenario.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {calculation && chatOpen && isDesktop && (
          <ChatPanel
            key={chatKey}
            input={calculation.input}
            anthropicKey={anthropicKey}
            onAnthropicKeyChange={setAnthropicKey}
            onClose={() => setChatOpen(false)}
            className="w-[24rem] shrink-0 border-l xl:w-[26rem]"
          />
        )}
      </main>

      {calculation && !isDesktop && (
        <Sheet open={chatOpen} onOpenChange={setChatOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-full gap-0 p-0 data-[side=right]:w-full sm:max-w-md"
          >
            <SheetTitle className="sr-only">Ask about this scenario</SheetTitle>
            <ChatPanel
              key={chatKey}
              input={calculation.input}
              anthropicKey={anthropicKey}
              onAnthropicKeyChange={setAnthropicKey}
              onClose={() => setChatOpen(false)}
              className="h-full"
            />
          </SheetContent>
        </Sheet>
      )}

      <ScenariosSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        activeId={scenario?.id ?? null}
        onOpen={(id) => void openScenario(id)}
        onDeleted={onDeleted}
      />
      <SaveScenarioDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        currentName={scenario?.name ?? null}
        onSave={save}
      />
    </div>
  );
}
