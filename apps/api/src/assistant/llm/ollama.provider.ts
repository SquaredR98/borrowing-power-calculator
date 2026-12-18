import { randomUUID } from 'node:crypto';

import { isAbort, LlmError } from './llm-error.js';
import type { LlmMessage, LlmProvider, LlmRequest, LlmTurn, ToolCall } from './llm.types.js';

/** The parts of Ollama's /api/chat response we use. */
interface OllamaChatResponse {
  message?: {
    content?: string;
    tool_calls?: { function: { name: string; arguments: unknown } }[];
  };
  prompt_eval_count?: number;
  eval_count?: number;
}

/**
 * Local model via Ollama's HTTP API (https://github.com/ollama/ollama/blob/main/docs/api.md).
 * Used for development so the assistant works with no API key and no cost.
 */
export class OllamaProvider implements LlmProvider {
  readonly name = 'ollama' as const;

  constructor(
    private readonly baseUrl: string,
    readonly model: string,
  ) {}

  async complete({ system, messages, tools, signal }: LlmRequest): Promise<LlmTurn> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal,
        body: JSON.stringify({
          model: this.model,
          stream: false,
          options: { temperature: 0.2 },
          messages: [{ role: 'system', content: system }, ...messages.map(toOllamaMessage)],
          tools: tools.map((t) => ({
            type: 'function',
            function: { name: t.name, description: t.description, parameters: t.parameters },
          })),
        }),
      });
    } catch (e) {
      if (isAbort(e))
        throw new LlmError('timeout', 'The assistant took too long to answer. Please try again.');
      throw new LlmError('unavailable', 'The local assistant (Ollama) is not running.');
    }

    if (response.status === 404) {
      throw new LlmError(
        'unavailable',
        `The local model "${this.model}" is not installed in Ollama.`,
      );
    }
    if (!response.ok) {
      throw new LlmError('failed', `The local assistant returned an error (${response.status}).`);
    }

    const data = (await response.json()) as OllamaChatResponse;
    const toolCalls: ToolCall[] = (data.message?.tool_calls ?? []).map((c) => ({
      id: randomUUID(),
      name: c.function.name,
      arguments:
        typeof c.function.arguments === 'string'
          ? safeParse(c.function.arguments)
          : c.function.arguments,
    }));
    return {
      text: data.message?.content ?? '',
      toolCalls,
      usage: { inputTokens: data.prompt_eval_count ?? 0, outputTokens: data.eval_count ?? 0 },
    };
  }
}

function toOllamaMessage(m: LlmMessage) {
  switch (m.role) {
    case 'user':
      return { role: 'user', content: m.content };
    case 'assistant':
      return {
        role: 'assistant',
        content: m.content,
        tool_calls: m.toolCalls.map((c) => ({
          function: { name: c.name, arguments: c.arguments },
        })),
      };
    case 'tool':
      return { role: 'tool', tool_name: m.name, content: m.content };
  }
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/** Quick health check for the status endpoint: is Ollama up, and is the model pulled? */
export async function ollamaHasModel(baseUrl: string, model: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return false;
    const body = (await res.json()) as { models?: { name: string }[] };
    return (body.models ?? []).some((m) => m.name === model || m.name === `${model}:latest`);
  } catch {
    return false;
  }
}
