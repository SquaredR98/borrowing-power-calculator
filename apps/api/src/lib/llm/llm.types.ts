import type { AssistantProviderName } from '@bp/shared';

/**
 * Provider-neutral shapes for one model call. The assistant's loop only uses
 * these, so it works the same with Ollama and Claude; each provider converts
 * to and from its own API format.
 */

export interface ToolCall {
  id: string;
  name: string;
  /** Parsed JSON arguments, exactly as the model sent them (validated by the tool). */
  arguments: unknown;
}

export type LlmMessage =
  | { role: 'user'; content: string }
  | {
      role: 'assistant';
      content: string;
      toolCalls: ToolCall[];
      /** The provider's original content, re-sent unchanged (Claude needs its thinking blocks back). */
      raw?: unknown;
    }
  | { role: 'tool'; toolCallId: string; name: string; content: string; isError?: boolean };

/** A tool the model may call. `parameters` is a JSON Schema object. */
export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LlmTurn {
  text: string;
  toolCalls: ToolCall[];
  raw?: unknown;
  usage?: { inputTokens: number; outputTokens: number };
}

export interface LlmRequest {
  system: string;
  messages: LlmMessage[];
  tools: ToolSpec[];
  signal: AbortSignal;
}

export interface LlmProvider {
  readonly name: AssistantProviderName;
  readonly model: string;
  complete(request: LlmRequest): Promise<LlmTurn>;
}
