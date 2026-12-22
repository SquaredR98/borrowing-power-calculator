import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

import type { AssistantErrorCode, AssistantErrorResponse } from '@bp/shared';

import { LlmError } from '../../lib/llm/llm-error.js';

/** How each assistant failure reaches the browser. The rest of the app is unaffected. */
const STATUS: Record<AssistantErrorCode, number> = {
  no_provider: 503,
  unavailable: 503,
  timeout: 504,
  invalid_key: 401,
  rate_limited: 429,
  refused: 422,
  failed: 502,
};

@Catch(LlmError)
export class LlmErrorFilter implements ExceptionFilter {
  catch(error: LlmError, host: ArgumentsHost): void {
    const statusCode = STATUS[error.code];
    const body: AssistantErrorResponse = { statusCode, code: error.code, message: error.message };
    host.switchToHttp().getResponse<Response>().status(statusCode).json(body);
  }
}
