import Anthropic from '@anthropic-ai/sdk';

import { LlmError } from './llm-error.js';
import type { LlmMessage, LlmProvider, LlmRequest, LlmTurn } from './llm.types.js';

type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type BetaContentBlockParam = Anthropic.Beta.Messages.BetaContentBlockParam;
type BetaToolResultBlockParam = Anthropic.Beta.Messages.BetaToolResultBlockParam;
type InputSchema = Anthropic.Beta.Messages.BetaTool['input_schema'];
export type Effort = 'low' | 'medium' | 'high';

/**
 * Claude via the official Anthropic SDK, using the broker's own API key.
 * A new client is created per request with that key; the key is never stored or logged.
 */
export class AnthropicProvider implements LlmProvider {
  readonly name = 'anthropic' as const;
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string,
    private readonly effort: Effort,
  ) {
    // One retry for transient errors; our own deadline (the request signal) bounds the total time.
    this.client = new Anthropic({ apiKey, maxRetries: 1 });
  }

  async complete({ system, messages, tools, signal }: LlmRequest): Promise<LlmTurn> {
    try {
      const response = await this.client.beta.messages.create(
        {
          model: this.model,
          max_tokens: 16000,
          system,
          messages: toAnthropicMessages(messages),
          tools: tools.map((t) => ({
            name: t.name,
            description: t.description,
            input_schema: t.parameters as InputSchema,
          })),
          output_config: { effort: this.effort },
          // If a safety classifier declines, the API retries on a suitable fallback model itself.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        },
        { signal },
      );

      if (response.stop_reason === 'refusal') {
        throw new LlmError('refused', 'The assistant declined to answer that question.');
      }

      let text = '';
      const toolCalls = [];
      for (const block of response.content) {
        if (block.type === 'text') text += block.text;
        if (block.type === 'tool_use')
          toolCalls.push({ id: block.id, name: block.name, arguments: block.input });
      }
      return {
        text,
        toolCalls,
        raw: response.content, // re-sent unchanged on the next step (keeps thinking blocks valid)
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    } catch (e) {
      throw toLlmError(e);
    }
  }
}

/** Checks a key without spending tokens: fetch this model's details. */
export async function checkAnthropicKey(apiKey: string, model: string): Promise<boolean> {
  try {
    await new Anthropic({ apiKey, maxRetries: 0, timeout: 10_000 }).models.retrieve(model);
    return true;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      return false;
    throw toLlmError(e);
  }
}

/** Most specific first. Messages are written for the broker and never echo the key. */
function toLlmError(e: unknown): LlmError {
  if (e instanceof LlmError) return e;
  if (
    e instanceof Anthropic.APIUserAbortError ||
    e instanceof Anthropic.APIConnectionTimeoutError
  ) {
    return new LlmError('timeout', 'Claude took too long to answer. Please try again.');
  }
  if (e instanceof Anthropic.AuthenticationError) {
    return new LlmError(
      'invalid_key',
      'Your Anthropic API key was rejected. Check it and try again.',
    );
  }
  if (e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) {
    return new LlmError('invalid_key', 'Your Anthropic API key cannot use this model.');
  }
  if (e instanceof Anthropic.RateLimitError) {
    return new LlmError(
      'rate_limited',
      'Claude is rate limiting this key. Wait a moment and try again.',
    );
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new LlmError(
      'unavailable',
      "Couldn't reach Claude. Check the connection and try again.",
    );
  }
  if (e instanceof Anthropic.APIError) {
    return new LlmError(
      'failed',
      `Claude returned an error (${e.status ?? 'unknown'}). Please try again.`,
    );
  }
  return new LlmError('failed', 'The assistant failed unexpectedly. Please try again.');
}

/**
 * Neutral messages → Anthropic format. Consecutive tool results become one
 * user message of tool_result blocks (the API expects them together).
 */
export function toAnthropicMessages(messages: LlmMessage[]): BetaMessageParam[] {
  const out: BetaMessageParam[] = [];
  for (const m of messages) {
    if (m.role === 'user') {
      out.push({ role: 'user', content: m.content });
    } else if (m.role === 'assistant') {
      out.push({
        role: 'assistant',
        content: (m.raw as BetaContentBlockParam[] | undefined) ?? m.content,
      });
    } else {
      const block: BetaToolResultBlockParam = {
        type: 'tool_result',
        tool_use_id: m.toolCallId,
        content: m.content,
        ...(m.isError ? { is_error: true } : {}),
      };
      const last = out[out.length - 1];
      if (last?.role === 'user' && Array.isArray(last.content)) {
        (last.content as BetaContentBlockParam[]).push(block);
      } else {
        out.push({ role: 'user', content: [block] });
      }
    }
  }
  return out;
}
