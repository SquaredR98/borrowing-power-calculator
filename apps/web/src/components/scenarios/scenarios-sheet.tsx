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
      <SheetContent side="left" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Saved scenarios</SheetTitle>
          <SheetDescription>Open a client to review, edit and recalculate.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          {state.status === 'loading' && (
            <p className="p-4 text-sm text-muted-foreground">Loading…</p>
          )}
          {state.status === 'error' && (
            <Alert variant="destructive" className="m-4 w-auto">
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          {state.status === 'ready' && state.scenarios.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              No saved scenarios yet. Calculate a client&apos;s borrowing power, then press Save.
            </p>
          )}
          {state.status === 'ready' && state.scenarios.length > 0 && (
            <ul className="divide-y">
              {state.scenarios.map((s) => (
                <li
                  key={s.id}
                  className={cn('flex items-stretch', s.id === activeId && 'bg-muted')}
                >
                  <button
                    type="button"
                    onClick={() => onOpen(s.id)}
                    className="min-w-0 flex-1 px-4 py-3 text-left hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                  >
                    <span className="block truncate font-medium">{s.name}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      {s.bestAmount > 0
                        ? `${formatCurrency(s.bestAmount)} · ${s.bestLenderNames.join(', ')}`
                        : 'No lender can lend'}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Saved {formatDateTime(s.updatedAt)}
                    </span>
                  </button>
                  <div className="flex items-center pr-2">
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
