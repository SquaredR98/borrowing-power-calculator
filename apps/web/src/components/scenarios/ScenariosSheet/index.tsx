'use client';

import { useEffect, useState } from 'react';

import type { ScenarioSummary } from '@bp/shared';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { api, ApiError } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

import styles from './styles.module.css';

interface ScenariosSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeId: string | null;
  onOpen: (id: string) => void;
  /** Called after a delete so the screen can clear a scenario that's currently open. */
  onDeleted: (id: string) => void;
}

type ListState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; scenarios: ScenarioSummary[] };

/** Slide-out list of saved scenarios: open or delete. Reloads each time it opens. */
export function ScenariosSheet({
  open,
  onOpenChange,
  activeId,
  onOpen,
  onDeleted,
}: ScenariosSheetProps) {
  const [state, setState] = useState<ListState>({ status: 'loading' });
  /** Delete needs a second click, so one stray tap can't lose a client's data. */
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .listScenarios()
      .then((scenarios) => !cancelled && setState({ status: 'ready', scenarios }))
      .catch((e: unknown) => {
        if (!cancelled)
          setState({
            status: 'error',
            message: e instanceof ApiError ? e.message : 'Could not load scenarios.',
          });
      });
    return () => {
      cancelled = true;
      setState({ status: 'loading' });
      setConfirmingId(null);
    };
  }, [open]);

  async function remove(id: string) {
    try {
      await api.deleteScenario(id);
      setState((s) =>
        s.status === 'ready' ? { ...s, scenarios: s.scenarios.filter((x) => x.id !== id) } : s,
      );
      onDeleted(id);
    } catch (e) {
      setState({
        status: 'error',
        message: e instanceof ApiError ? e.message : 'Could not delete the scenario.',
      });
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className={styles.sheet}>
        <SheetHeader className={styles.header}>
          <SheetTitle>Saved scenarios</SheetTitle>
          <SheetDescription>Open a client to review, edit and recalculate.</SheetDescription>
        </SheetHeader>

        <div className={styles.list}>
          {state.status === 'loading' && <p className={styles.message}>Loading…</p>}
          {state.status === 'error' && (
            <Alert variant="destructive" className={styles.error}>
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          {state.status === 'ready' && state.scenarios.length === 0 && (
            <p className={styles.message}>
              No saved scenarios yet. Calculate a client&apos;s borrowing power, then press Save.
            </p>
          )}
          {state.status === 'ready' && state.scenarios.length > 0 && (
            <ul className={styles.items}>
              {state.scenarios.map((s) => (
                <li key={s.id} className={cn(styles.item, s.id === activeId && styles.itemActive)}>
                  <button type="button" onClick={() => onOpen(s.id)} className={styles.open}>
                    <span className={styles.name}>{s.name}</span>
                    <span className={styles.best}>
                      {s.bestAmount > 0
                        ? `${formatCurrency(s.bestAmount)} · ${s.bestLenderNames.join(', ')}`
                        : 'No lender can lend'}
                    </span>
                    <span className={styles.date}>Saved {formatDateTime(s.updatedAt)}</span>
                  </button>
                  <div className={styles.actions}>
                    {confirmingId === s.id ? (
                      <Button size="sm" variant="destructive" onClick={() => void remove(s.id)}>
                        Confirm delete
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${s.name}`}
                        onClick={() => setConfirmingId(s.id)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
