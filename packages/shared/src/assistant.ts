import { z } from 'zod';

import { ClientInputSchema } from './client-input.js';
import type { LimitApplied } from './results.js';

/**
 * "Ask about this scenario": the AI assistant's request/response contract.
 *
 * The browser sends the scenario inputs and the chat so far (text only);
 * the server runs the model, which must get every number from the calculator
 * through tool calls. The reply carries those tool results as `evidence`
 * so the broker can check the numbers.
 */

export const CHAT_LIMITS = { maxMessages: 20, maxMessageLength: 2000 } as const;

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z
    .string()
    .trim()
    .min(1, 'Message is empty')
    .max(
      CHAT_LIMITS.maxMessageLength,
      `Messages must be ${CHAT_LIMITS.maxMessageLength} characters or fewer`,
    ),
});

export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const AssistantChatRequestSchema = z.object({
  /** The client scenario the questions are about (the inputs behind the results on screen). */
  input: ClientInputSchema,
  /** Conversation so far, oldest first, ending with the broker's new question. */
  messages: z
    .array(ChatMessageSchema)
    .min(1, 'Ask a question')
    .max(CHAT_LIMITS.maxMessages, 'This conversation is too long. Start a new one.')
    .refine((m) => m[m.length - 1]?.role === 'user', 'The last message must be the question'),
});

export type AssistantChatRequest = z.input<typeof AssistantChatRequestSchema>;

/** Header carrying the broker's own Anthropic API key. Used for one request; never stored or logged. */
export const ANTHROPIC_KEY_HEADER = 'x-anthropic-api-key';

export type AssistantProviderName = 'ollama' | 'anthropic';

/** One changed input in a what-if, e.g. credit card limits 15000 → 5000. */
export interface InputChange {
  field: string;
  label: string;
  from: number | string;
  to: number | string;
}

/** A recalculation the assistant ran (calculate_borrowing_power). */
export interface ScenarioEvidence {
  kind: 'scenario';
  /** e.g. "Credit card limits $15,000 → $5,000", or "Current scenario". */
  title: string;
  changes: InputChange[];
  results: {
    lenderId: string;
    lenderName: string;
    maxBorrowing: number;
    /** Difference from the current scenario (computed by the server, not the model). */
    change: number;
    limitApplied: LimitApplied;
    negativeSurplus: boolean;
    monthlyRepayment: number;
  }[];
  bestLenderIds: string[];
}

/** A ranking of what would raise the best offer most (rank_borrowing_constraints). */
export interface ConstraintsEvidence {
  kind: 'constraints';
  title: string;
  /** Best offer in the current scenario. */
  currentBest: number;
  levers: {
    label: string;
    /** Best offer with this change applied. */
    bestMaxBorrowing: number;
    /** Gain versus the current best offer. */
    change: number;
  }[];
}

export type Evidence = ScenarioEvidence | ConstraintsEvidence;

export interface AssistantReply {
  message: string;
  /** Every calculation behind the answer, in the order the model ran them. */
  evidence: Evidence[];
  /**
   * Numbers in the answer that don't match the scenario or any tool result.
   * Non-empty means the model may have done its own maths; the UI warns.
   */
  unverifiedNumbers: string[];
  provider: AssistantProviderName;
  model: string;
  durationMs: number;
}

export type AssistantErrorCode =
  'no_provider' | 'timeout' | 'unavailable' | 'invalid_key' | 'rate_limited' | 'refused' | 'failed';

export interface AssistantErrorResponse {
  statusCode: number;
  code: AssistantErrorCode;
  message: string;
}

export interface AssistantStatus {
  /** Local model via Ollama; usable without a key when available. */
  ollama: { available: boolean; model: string };
  /** Claude: always needs the broker's own key (no server key). */
  anthropic: { model: string };
}
