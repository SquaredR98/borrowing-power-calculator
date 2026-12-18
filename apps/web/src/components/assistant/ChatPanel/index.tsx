'use client';

import { AlertTriangle, KeyRound, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  CHAT_LIMITS,
  type AssistantReply,
  type AssistantStatus,
  type ChatMessage,
  type ClientInput,
} from '@bp/shared';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

import { AnthropicKeyForm } from '../AnthropicKeyForm';
import { EvidenceView } from '../EvidenceView';
import styles from './styles.module.css';

/** The example questions from the brief, offered as one-tap starters. */
const SUGGESTIONS = [
  'Why can this client borrow more from Lender C?',
  'What if they paid off the car loan?',
  'How much would the limit change if the credit card limit dropped to $5,000?',
  'Which input is holding this client back the most?',
];

type Entry =
  | { role: 'user'; content: string }
  | { role: 'assistant'; reply: AssistantReply }
  | { role: 'error'; message: string; question: string };

interface ChatPanelProps {
  /** The scenario being discussed: the inputs behind the results on screen. */
  input: ClientInput;
  /** The broker's own Anthropic key, held in memory by the parent (lost on reload by design). */
  anthropicKey: string | null;
  onAnthropicKeyChange: (key: string | null) => void;
  onClose?: () => void;
  className?: string;
}

/**
 * "Ask about this scenario". The parent re-mounts this panel (via `key`) when
 * the scenario changes, so a conversation is always about the numbers on screen.
 * If the assistant fails, only this panel shows the error; the rest of the app is unaffected.
 */
export function ChatPanel({
  input,
  anthropicKey,
  onAnthropicKeyChange,
  onClose,
  className,
}: ChatPanelProps) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [showKeyForm, setShowKeyForm] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .assistantStatus()
      .then((s) => !cancelled && setStatus(s))
      .catch(
        () =>
          !cancelled &&
          setStatus({ ollama: { available: false, model: '' }, anthropic: { model: '' } }),
      );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [entries, pending]);

  const usingClaude = Boolean(anthropicKey);
  const canAsk = usingClaude || status?.ollama.available === true;
  const modelLabel = usingClaude
    ? `Claude (${status?.anthropic.model ?? 'your key'})`
    : status?.ollama.available
      ? `Local model (${status.ollama.model})`
      : null;

  async function ask(question: string) {
    const text = question.trim();
    if (!text || pending || !canAsk) return;

    // Send the earlier questions and answers as plain text, plus the new question.
    const history = entries.flatMap((e): ChatMessage[] =>
      e.role === 'user'
        ? [{ role: 'user', content: e.content }]
        : e.role === 'assistant'
          ? [{ role: 'assistant', content: e.reply.message }]
          : [],
    );
    // A failed question has no answer; drop it so the history alternates.
    const lastUser =
      history.length && history[history.length - 1].role === 'user'
        ? history.slice(0, -1)
        : history;
    const messages: ChatMessage[] = [...lastUser, { role: 'user' as const, content: text }].slice(
      -CHAT_LIMITS.maxMessages,
    );

    setEntries((prev) => [...prev, { role: 'user', content: text }]);
    setDraft('');
    setPending(true);
    try {
      const reply = await api.askAssistant({ input, messages }, anthropicKey ?? undefined);
      setEntries((prev) => [...prev, { role: 'assistant', reply }]);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'The assistant failed. Please try again.';
      if (e instanceof ApiError && e.code === 'invalid_key') setShowKeyForm(true);
      setEntries((prev) => [...prev, { role: 'error', message, question: text }]);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-label="Ask about this scenario" className={cn(styles.panel, className)}>
      <header className={styles.header}>
        <Sparkles aria-hidden className={styles.headerIcon} />
        <div className={styles.headerText}>
          <h2 className={styles.title}>Ask about this scenario</h2>
          <p className={styles.model}>
            {status === null ? 'Checking…' : (modelLabel ?? 'Add your Anthropic API key to start')}
          </p>
        </div>
        <Button
          size="icon-sm"
          variant={showKeyForm ? 'secondary' : 'ghost'}
          aria-label="Anthropic API key"
          aria-expanded={showKeyForm}
          onClick={() => setShowKeyForm((v) => !v)}
        >
          <KeyRound aria-hidden />
        </Button>
        {onClose && (
          <Button size="icon-sm" variant="ghost" aria-label="Close assistant" onClick={onClose}>
            <X aria-hidden />
          </Button>
        )}
      </header>

      {(showKeyForm || (status !== null && !canAsk)) && (
        <AnthropicKeyForm
          currentKey={anthropicKey}
          onChange={(key) => {
            onAnthropicKeyChange(key);
            if (key) setShowKeyForm(false);
          }}
        />
      )}

      <div className={styles.messages} aria-live="polite">
        {entries.length === 0 && (
          <div className={styles.intro}>
            <p className={styles.muted}>
              Ask in plain English. Every number comes from the calculator, and the figures behind
              each answer are shown so you can check them.
            </p>
            <div className={styles.suggestions}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!canAsk || pending}
                  onClick={() => void ask(s)}
                  className={styles.suggestion}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {entries.map((e, i) => {
          if (e.role === 'user') {
            return (
              <p key={i} className={styles.question}>
                {e.content}
              </p>
            );
          }
          if (e.role === 'error') {
            return (
              <Alert key={i} variant="destructive">
                <AlertDescription className={styles.errorBody}>
                  <span>{e.message}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className={styles.retry}
                    onClick={() => void ask(e.question)}
                  >
                    Try again
                  </Button>
                </AlertDescription>
              </Alert>
            );
          }
          const { reply } = e;
          return (
            <div key={i} className={styles.answer}>
              <p className={styles.answerText}>{reply.message}</p>
              {reply.unverifiedNumbers.length > 0 && (
                <p role="note" className={styles.warning}>
                  <AlertTriangle aria-hidden className={styles.warningIcon} />
                  <span>
                    Check {reply.unverifiedNumbers.join(', ')}:{' '}
                    {reply.unverifiedNumbers.length > 1 ? 'these did' : 'this did'} not come from
                    the calculator.
                  </span>
                </p>
              )}
              {reply.evidence.map((ev, j) => (
                <EvidenceView key={j} evidence={ev} />
              ))}
              <p className={styles.meta}>
                {reply.model} · {(reply.durationMs / 1000).toFixed(1)}s
                {reply.evidence.length === 0 && ' · answered from the results on screen'}
              </p>
            </div>
          );
        })}

        {pending && (
          <p className={styles.muted}>
            Working it out with the calculator…
            {!usingClaude && (
              <span className={styles.pendingHint}>A local model can take a few seconds.</span>
            )}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
        className={styles.composer}
      >
        <label htmlFor="assistant-question" className={styles.visuallyHidden}>
          Your question
        </label>
        <textarea
          id="assistant-question"
          rows={2}
          maxLength={CHAT_LIMITS.maxMessageLength}
          value={draft}
          disabled={!canAsk}
          placeholder={
            canAsk ? 'e.g. What if their rent went up by $300?' : 'Add an API key to ask questions'
          }
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void ask(draft);
            }
          }}
          className={styles.textarea}
        />
        <Button
          type="submit"
          size="icon"
          disabled={!canAsk || pending || !draft.trim()}
          aria-label="Send"
        >
          <Send aria-hidden />
        </Button>
      </form>
    </section>
  );
}
