import { Injectable } from '@nestjs/common';

import type { AssistantStatus } from '@bp/shared';

import { env } from '../../config/env.js';
import { AnthropicProvider, checkAnthropicKey } from '../../lib/llm/anthropic.provider.js';
import { LlmError } from '../../lib/llm/llm-error.js';
import type { LlmProvider } from '../../lib/llm/llm.types.js';
import { ollamaHasModel, OllamaProvider } from '../../lib/llm/ollama.provider.js';

/**
 * Picks the model for a request:
 *   1. the broker sent their own Anthropic key → Claude with that key;
 *   2. otherwise, Ollama if it's configured (local development);
 *   3. otherwise, no assistant: the broker is asked for a key.
 * There is deliberately no server-side Anthropic key.
 * Tests replace this class with one that returns a scripted fake model.
 */
@Injectable()
export class LlmProviderFactory {
  forRequest(userAnthropicKey: string | undefined): LlmProvider {
    if (userAnthropicKey)
      return new AnthropicProvider(userAnthropicKey, env.ANTHROPIC_MODEL, env.ANTHROPIC_EFFORT);
    if (env.OLLAMA_URL) return new OllamaProvider(env.OLLAMA_URL, env.OLLAMA_MODEL);
    throw new LlmError('no_provider', 'Add your Anthropic API key to use the assistant.');
  }

  async status(): Promise<AssistantStatus> {
    return {
      ollama: {
        available: env.OLLAMA_URL ? await ollamaHasModel(env.OLLAMA_URL, env.OLLAMA_MODEL) : false,
        model: env.OLLAMA_MODEL,
      },
      anthropic: { model: env.ANTHROPIC_MODEL },
    };
  }

  checkKey(apiKey: string): Promise<boolean> {
    return checkAnthropicKey(apiKey, env.ANTHROPIC_MODEL);
  }
}
