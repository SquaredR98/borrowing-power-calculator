'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';

import styles from './styles.module.css';

/**
 * Lets the broker use Claude with their own Anthropic API key.
 * The key is checked once (no tokens spent), then kept only in this tab's memory
 * and sent with each question. It is never saved, and the server never stores or logs it.
 */
export function AnthropicKeyForm({
  currentKey,
  onChange,
}: {
  currentKey: string | null;
  onChange: (key: string | null) => void;
}) {
  const [value, setValue] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitKey() {
    const key = value.trim();
    if (!key) return;
    setChecking(true);
    setError(null);
    try {
      const { valid } = await api.checkAnthropicKey(key);
      if (valid) {
        onChange(key);
        setValue('');
      } else {
        setError('That key was rejected by Anthropic.');
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not check the key. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className={styles.panel}>
      {currentKey ? (
        <div className={styles.current}>
          <p className={styles.currentText}>
            Using your Claude key ending{' '}
            <span className={styles.keyEnding}>…{currentKey.slice(-4)}</span>
          </p>
          <Button size="sm" variant="outline" onClick={() => onChange(null)}>
            Remove key
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitKey();
          }}
          className={styles.form}
        >
          <label htmlFor="anthropic-key" className={styles.label}>
            Your Anthropic API key
          </label>
          <div className={styles.row}>
            <Input
              id="anthropic-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-…"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby="anthropic-key-help"
            />
            <Button type="submit" size="default" disabled={checking || !value.trim()}>
              {checking ? 'Checking…' : 'Use key'}
            </Button>
          </div>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </form>
      )}
      <p id="anthropic-key-help" className={styles.help}>
        Kept in this tab only and sent with your questions over HTTPS. It is never saved, and
        it&apos;s cleared when you reload.
      </p>
    </div>
  );
}
