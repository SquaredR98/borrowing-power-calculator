import type { LlmProvider, LlmRequest, LlmTurn } from '../../../lib/llm/llm.types.js';

/**
 * A scripted stand-in for a real model. Each call returns the next scripted
 * turn (or throws it, if it's an Error). Records every request it received.
 */
export class FakeProvider implements LlmProvider {
  readonly name = 'ollama' as const;
  readonly model = 'fake-model';
  readonly requests: LlmRequest[] = [];

  constructor(private readonly script: (LlmTurn | Error)[]) {}

  async complete(request: LlmRequest): Promise<LlmTurn> {
    // Copy the messages: the service keeps appending to the same array.
    this.requests.push({ ...request, messages: [...request.messages] });
    const next = this.script.shift();
    if (!next) throw new Error('FakeProvider: script exhausted');
    if (next instanceof Error) throw next;
    return next;
  }
}
