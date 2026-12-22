import { Injectable } from '@nestjs/common';

import type { AssistantReply, ChatMessage, ClientInput, Evidence } from '@bp/shared';

import { env } from '../../config/env.js';
import { LlmError } from '../../lib/llm/llm-error.js';
import type { LlmMessage } from '../../lib/llm/llm.types.js';
import {
  collectKnownNumbers,
  findUnverifiedNumbers,
} from '../../lib/number-check/verify-numbers.js';
import { logAiCall } from '../../utils/ai-call-log.js';
import { CalculatorService } from '../calculator/calculator.service.js';
import { LlmProviderFactory } from './llm-provider.factory.js';
import { buildSystemPrompt, PROMPT_VERSION } from './prompt.js';
import { ScenarioTools, TOOL_SPECS } from './tools/scenario-tools.js';

interface ChatRequest {
  input: ClientInput;
  messages: ChatMessage[];
}

/**
 * "Ask about this scenario". The loop:
 *   1. calculate the current scenario (the model is given these results);
 *   2. ask the model; if it calls tools, run them through the real calculator
 *      and send the results back; repeat until it answers (max AI_MAX_STEPS);
 *   3. check every number in the answer against what the model was given.
 * The same loop serves Ollama and Claude.
 */
@Injectable()
export class AssistantService {
  constructor(
    private readonly calculator: CalculatorService,
    private readonly providers: LlmProviderFactory,
  ) {}

  async chat(
    { input, messages: history }: ChatRequest,
    userAnthropicKey?: string,
  ): Promise<AssistantReply> {
    const provider = this.providers.forRequest(userAnthropicKey);
    const started = Date.now();
    const comparison = await this.calculator.calculate(input);
    const tools = new ScenarioTools(this.calculator, input, comparison);
    const system = buildSystemPrompt(input, comparison);
    const signal = AbortSignal.timeout(env.AI_TIMEOUT_MS);

    const messages: LlmMessage[] = history.map((m) =>
      m.role === 'user'
        ? { role: 'user', content: m.content }
        : { role: 'assistant', content: m.content, toolCalls: [] },
    );
    const evidence: Evidence[] = [];
    const toolOutputs: string[] = [];
    const toolsCalled: string[] = [];
    let inputTokens = 0;
    let outputTokens = 0;
    let steps = 0;

    const log = (outcome: string, unverifiedNumbers = 0) =>
      logAiCall({
        provider: provider.name,
        model: provider.model,
        promptVersion: PROMPT_VERSION,
        outcome,
        steps,
        toolsCalled,
        durationMs: Date.now() - started,
        inputTokens,
        outputTokens,
        unverifiedNumbers,
      });

    try {
      while (steps < env.AI_MAX_STEPS) {
        steps++;
        const turn = await provider.complete({ system, messages, tools: TOOL_SPECS, signal });
        inputTokens += turn.usage?.inputTokens ?? 0;
        outputTokens += turn.usage?.outputTokens ?? 0;

        if (turn.toolCalls.length === 0) {
          const message =
            turn.text.trim() ||
            "I couldn't produce an answer to that. Could you rephrase the question?";
          const known = collectKnownNumbers(input, comparison, toolOutputs, evidence);
          const unverifiedNumbers = findUnverifiedNumbers(message, known);
          log('answered', unverifiedNumbers.length);
          return {
            message,
            evidence,
            unverifiedNumbers,
            provider: provider.name,
            model: provider.model,
            durationMs: Date.now() - started,
          };
        }

        messages.push({
          role: 'assistant',
          content: turn.text,
          toolCalls: turn.toolCalls,
          raw: turn.raw,
        });
        for (const call of turn.toolCalls) {
          const outcome = await tools.run(call);
          toolsCalled.push(call.name);
          toolOutputs.push(outcome.content);
          if (outcome.evidence) evidence.push(outcome.evidence);
          messages.push({
            role: 'tool',
            toolCallId: call.id,
            name: call.name,
            content: outcome.content,
            isError: outcome.isError,
          });
        }
      }
      throw new LlmError(
        'failed',
        'The assistant needed too many steps for that question. Try asking something more specific.',
      );
    } catch (e) {
      log(e instanceof LlmError ? e.code : 'error');
      throw e;
    }
  }
}
