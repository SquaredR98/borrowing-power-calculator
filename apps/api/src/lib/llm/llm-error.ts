import type { AssistantErrorCode } from '@bp/shared';

/**
 * A model call that failed in a way the broker should hear about.
 * Providers translate their own errors into one of these codes, and the
 * controller turns the code into an HTTP status and a plain-English message.
 * Messages never include keys or raw provider responses.
 */
export class LlmError extends Error {
  constructor(
    readonly code: AssistantErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

/** True for both our own deadline and a fetch/SDK abort. */
export function isAbort(e: unknown): boolean {
  return e instanceof Error && (e.name === 'AbortError' || e.name === 'TimeoutError');
}
