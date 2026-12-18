import { Logger } from '@nestjs/common';

/**
 * One structured log line per assistant request: which prompt version, which
 * tools ran, how long it took, tokens and an estimated cost. Never logs the
 * question, the answer or any key.
 */

/** USD per million tokens [input, output]. Ollama runs locally, so it costs nothing. */
const PRICES: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
};

export interface AiCallRecord {
  provider: string;
  model: string;
  promptVersion: string;
  outcome: string;
  steps: number;
  toolsCalled: string[];
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
  unverifiedNumbers: number;
}

const logger = new Logger('AiCall');

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number | null {
  const price = PRICES[model];
  if (!price) return null;
  return Number(((inputTokens * price[0] + outputTokens * price[1]) / 1_000_000).toFixed(6));
}

export function logAiCall(record: AiCallRecord): void {
  const costUsd =
    record.provider === 'ollama'
      ? 0
      : estimateCostUsd(record.model, record.inputTokens, record.outputTokens);
  logger.log(JSON.stringify({ event: 'ai_call', ...record, costUsd }));
}
