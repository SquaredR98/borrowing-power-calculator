'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';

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
    <div className="grid gap-2 border-b bg-background px-4 py-3 text-sm">
      {currentKey ? (
        <div className="flex items-center gap-2">
          <p className="flex-1 text-xs">
            Using your Claude key ending <span className="font-mono">…{currentKey.slice(-4)}</span>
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
          className="grid gap-2"
        >
          <label htmlFor="anthropic-key" className="text-xs font-medium">
            Your Anthropic API key
          </label>
          <div className="flex gap-2">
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
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </form>
      )}
      <p id="anthropic-key-help" className="text-xs text-muted-foreground">
        Kept in this tab only and sent with your questions over HTTPS. It is never saved, and
        it&apos;s cleared when you reload.
      </p>
    </div>
  );
}
