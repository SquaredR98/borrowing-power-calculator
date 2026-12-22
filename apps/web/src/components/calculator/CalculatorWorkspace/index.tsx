'use client';

import {
  ArrowLeft,
  FileDown,
  FolderOpen,
  MessageSquare,
  Plus,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import type { BorrowingComparison, ClientInput, FieldError, Scenario } from '@bp/shared';

import { ChatPanel } from '@/components/assistant/ChatPanel';
import { ResultsPanel } from '@/components/results/ResultsPanel';
import { SaveScenarioDialog, type SaveMode } from '@/components/scenarios/SaveScenarioDialog';
import { ScenariosSheet } from '@/components/scenarios/ScenariosSheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/use-media-query';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

import { ClientForm } from '../ClientForm';
import styles from './styles.module.css';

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
  const [downloading, setDownloading] = useState(false);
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
  /**
   * Downloads the results as a PDF. The server recalculates from the inputs and builds
   * the file; the browser only saves it.
   */
  async function downloadPdf() {
    if (!calculation) return;
    setDownloading(true);
    setError(null);
    try {
      const { file, filename } = await api.downloadReport({
        input: calculation.input,
        name: scenario?.name,
      });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      // Give the browser a moment to start the download before releasing the file.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not create the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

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
    <div className={styles.layout}>
      <aside className={cn(styles.sidebar, step === 'results' && styles.hiddenOnMobile)}>
        <header className={styles.sidebarHeader}>
          <div className={styles.brand}>
            <p className={styles.step}>Step 1 of 2</p>
            <h1 className={styles.title}>Borrowing power</h1>
            <p className={styles.subtitle}>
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
          <Link
            href="/admin"
            className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
            aria-label="Lender rules"
            title="Lender rules"
          >
            <SlidersHorizontal aria-hidden />
          </Link>
        </header>
        {error && (
          <Alert variant="destructive" className={styles.mobileError}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <ClientForm
          key={formSeed.key}
          initialValues={formSeed.values}
          onSubmit={calculate}
          submitting={submitting}
          className={styles.form}
        />
      </aside>

      <main className={cn(styles.main, step === 'form' && styles.hiddenOnMobile)}>
        <div aria-live="polite" className={styles.resultsScroll}>
          <div className={styles.mobileBar}>
            <Button variant="ghost" onClick={() => setStep('form')}>
              <ArrowLeft aria-hidden /> Edit details
            </Button>
            <span className={styles.mobileStep}>Step 2 of 2</span>
          </div>

          <div className={styles.content}>
            {error && (
              <Alert variant="destructive" className={styles.desktopError}>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {calculation && (
              <div className={styles.resultsHeader}>
                <div className={styles.resultsHeaderText}>
                  <p className={styles.scenarioName}>{scenario?.name ?? 'Unsaved calculation'}</p>
                  <p className={styles.scenarioStatus}>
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
                <Button variant="outline" onClick={() => void downloadPdf()} disabled={downloading}>
                  <FileDown aria-hidden /> {downloading ? 'Preparing PDF…' : 'Download PDF'}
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
              <div className={styles.empty}>
                <div className={styles.emptyInner}>
                  <p className={styles.emptyTitle}>No results yet</p>
                  <p className={styles.emptyText}>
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
            className={styles.dockedChat}
          />
        )}
      </main>

      {calculation && !isDesktop && (
        <Sheet open={chatOpen} onOpenChange={setChatOpen}>
          <SheetContent side="right" showCloseButton={false} className={styles.chatSheet}>
            <SheetTitle className={styles.visuallyHidden}>Ask about this scenario</SheetTitle>
            <ChatPanel
              key={chatKey}
              input={calculation.input}
              anthropicKey={anthropicKey}
              onAnthropicKeyChange={setAnthropicKey}
              onClose={() => setChatOpen(false)}
              className={styles.chatSheetPanel}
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
