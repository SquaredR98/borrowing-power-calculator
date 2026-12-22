'use client';

import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { AdminLender } from '@bp/shared';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';

import { AdminTokenForm } from '../AdminTokenForm';
import { LenderFormDialog, type LenderFormOutput } from '../LenderFormDialog';
import { LendersTable } from '../LendersTable';
import styles from './styles.module.css';

const errorText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

/**
 * /admin: view every lender's rules; with the admin token, add, edit, retire or reactivate.
 * The token lives only in this component's state, so a reload locks the screen again.
 * All checks happen on the server; this screen only collects input and shows results.
 */
export function AdminWorkspace() {
  const [lenders, setLenders] = useState<AdminLender[] | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminLender | 'new' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function reload() {
    return api
      .listAdminLenders()
      .then(setLenders, (e: unknown) => setError(errorText(e, 'Could not load the lenders.')));
  }

  useEffect(() => {
    void reload();
  }, []);

  /** A rejected token (401) locks the screen, e.g. after the token was changed on the server. */
  function handleWriteError(e: unknown): never {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setToken(null);
    if (e instanceof ApiError && e.status === 404) {
      throw new ApiError('That lender no longer exists. Reload the page.', 404);
    }
    throw e;
  }

  async function save(values: LenderFormOutput) {
    if (!token) return;
    const { id, ...rules } = values;
    try {
      if (editing === 'new') await api.createLender(values, token);
      else await api.updateLender(id, rules, token);
    } catch (e) {
      handleWriteError(e);
    }
    setEditing(null);
    setNotice(`${values.name} saved. The next calculation uses these rules.`);
    await reload();
  }

  async function setActive(lender: AdminLender, isActive: boolean) {
    if (!token) return;
    const { id, updatedAt, ...rules } = lender;
    setBusyId(id);
    setError(null);
    try {
      await api.updateLender(id, { ...rules, isActive }, token);
      setNotice(
        isActive
          ? `${lender.name} is back in calculations.`
          : `${lender.name} is retired: left out of new calculations, nothing deleted.`,
      );
      await reload();
    } catch (e) {
      try {
        handleWriteError(e);
      } catch (shown) {
        setError(errorText(shown, 'Could not update the lender.'));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          <ArrowLeft aria-hidden /> Calculator
        </Link>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Lender rules</h1>
          <p className={styles.subtitle}>
            The rules each lender uses. Calculations read them from the database every time.
          </p>
        </div>
        <span className={styles.headerSpacer} aria-hidden />
        {token && (
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden /> Add lender
          </Button>
        )}
      </header>

      <AdminTokenForm
        unlocked={token !== null}
        onUnlock={(t) => {
          setToken(t);
          setError(null);
        }}
        onLock={() => setToken(null)}
      />

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}

      {lenders === null ? (
        !error && <p className={styles.loading}>Loading lenders…</p>
      ) : (
        <LendersTable
          lenders={lenders}
          canEdit={token !== null}
          busyId={busyId}
          onEdit={(l) => {
            setNotice(null);
            setEditing(l);
          }}
          onSetActive={(l, active) => void setActive(l, active)}
        />
      )}

      <LenderFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        lender={editing === 'new' ? null : editing}
        onSave={save}
      />
    </main>
  );
}
