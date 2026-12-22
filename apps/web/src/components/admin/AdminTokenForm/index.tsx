'use client';

import { Lock, LockOpen } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';

import styles from './styles.module.css';

/**
 * Unlocks editing. The token is checked with the server once, then kept only in
 * this tab's memory and sent with each change. It is never saved; reloading locks again.
 */
export function AdminTokenForm({
  unlocked,
  onUnlock,
  onLock,
}: {
  unlocked: boolean;
  onUnlock: (token: string) => void;
  onLock: () => void;
}) {
  const [value, setValue] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlock() {
    const token = value.trim();
    if (!token) return;
    setChecking(true);
    setError(null);
    try {
      await api.checkAdminToken(token);
      setValue('');
      onUnlock(token);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not check the token. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  if (unlocked) {
    return (
      <div className={styles.unlocked}>
        <LockOpen aria-hidden className={styles.icon} />
        <p className={styles.unlockedText}>Editing unlocked for this tab.</p>
        <Button size="sm" variant="outline" onClick={onLock}>
          <Lock aria-hidden /> Lock
        </Button>
      </div>
    );
  }

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void unlock();
      }}
    >
      <label htmlFor="admin-token" className={styles.label}>
        Admin token
      </label>
      <div className={styles.row}>
        <Input
          id="admin-token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby="admin-token-help"
        />
        <Button type="submit" disabled={checking || !value.trim()}>
          {checking ? 'Checking…' : 'Unlock editing'}
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <p id="admin-token-help" className={styles.help}>
        Anyone can view the rules. Changing them needs the token set on the server. It stays in this
        tab only and is cleared when you reload.
      </p>
    </form>
  );
}
