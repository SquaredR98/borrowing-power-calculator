import {
  ADMIN_TOKEN_HEADER,
  ANTHROPIC_KEY_HEADER,
  type AdminLender,
  type AssistantChatRequest,
  type AssistantReply,
  type AssistantStatus,
  type BorrowingComparison,
  type ClientInput,
  type FieldError,
  type LenderCreate,
  type LenderUpdate,
  type SaveScenarioRequest,
  type Scenario,
  type ScenarioSummary,
  type ValidationErrorResponse,
} from '@bp/shared';

/**
 * The only place the web app talks to the API.
 * Every call returns typed data or throws an ApiError with a message a user can read.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status, or 0 when the server couldn't be reached at all. */
    readonly status: number,
    /** Per-field problems from a 400 response, mapped onto the form. */
    readonly fieldErrors: FieldError[] = [],
    /** Machine-readable reason from the assistant (e.g. 'invalid_key', 'timeout'). */
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isValidationError(body: unknown): body is ValidationErrorResponse {
  return (
    typeof body === 'object' &&
    body !== null &&
    Array.isArray((body as ValidationErrorResponse).errors)
  );
}

function hasMessage(body: unknown): body is { message: string } {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as { message?: unknown }).message === 'string'
  );
}

function isAssistantError(body: unknown): body is { code: string; message: string } {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as { code?: unknown }).code === 'string'
  );
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'TimeoutError') {
      throw new ApiError('That took too long. Please try again.', 0, [], 'timeout');
    }
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;

  if (response.status === 400 && isValidationError(body)) {
    throw new ApiError('Some details need fixing.', 400, body.errors);
  }
  // A duplicate lender id or name: the message, plus the field so the form can mark it.
  if (response.status === 409 && isValidationError(body)) {
    throw new ApiError(body.message, 409, body.errors);
  }
  // Admin token missing, wrong (401) or not configured on the server (403).
  if ((response.status === 401 || response.status === 403) && hasMessage(body)) {
    throw new ApiError(body.message, response.status);
  }
  // Assistant errors carry their own readable message and a code.
  if (isAssistantError(body)) throw new ApiError(body.message, response.status, [], body.code);
  if (response.status === 404) throw new ApiError('That scenario no longer exists.', 404);
  throw new ApiError('Something went wrong on our side. Please try again.', response.status);
}

export const api = {
  calculate: (input: ClientInput) =>
    request<BorrowingComparison>('/calculate', { method: 'POST', body: JSON.stringify(input) }),

  listScenarios: () => request<ScenarioSummary[]>('/scenarios'),
  getScenario: (id: string) => request<Scenario>(`/scenarios/${encodeURIComponent(id)}`),
  createScenario: (body: SaveScenarioRequest) =>
    request<Scenario>('/scenarios', { method: 'POST', body: JSON.stringify(body) }),
  updateScenario: (id: string, body: SaveScenarioRequest) =>
    request<Scenario>(`/scenarios/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteScenario: (id: string) =>
    request<void>(`/scenarios/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  assistantStatus: () => request<AssistantStatus>('/assistant/status'),
  /** The key (if any) goes in a header for this one request; it is never stored. */
  askAssistant: (body: AssistantChatRequest, anthropicKey?: string) =>
    request<AssistantReply>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: anthropicKey ? { [ANTHROPIC_KEY_HEADER]: anthropicKey } : undefined,
      // Slightly longer than the server's own deadline, so the server's message wins.
      signal: AbortSignal.timeout(100_000),
    }),
  checkAnthropicKey: (anthropicKey: string) =>
    request<{ valid: boolean }>('/assistant/check-key', {
      method: 'POST',
      headers: { [ANTHROPIC_KEY_HEADER]: anthropicKey },
    }),

  /** Every lender, including retired ones. Reading needs no token. */
  listAdminLenders: () => request<AdminLender[]>('/admin/lenders'),
  /** 204 if the admin token is right; throws ApiError 401/403 otherwise. */
  checkAdminToken: (token: string) =>
    request<void>('/admin/check', { method: 'POST', headers: { [ADMIN_TOKEN_HEADER]: token } }),
  createLender: (body: LenderCreate, token: string) =>
    request<AdminLender>('/admin/lenders', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { [ADMIN_TOKEN_HEADER]: token },
    }),
  updateLender: (id: string, body: LenderUpdate, token: string) =>
    request<AdminLender>(`/admin/lenders/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: { [ADMIN_TOKEN_HEADER]: token },
    }),
};
