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
  type LenderRules,
  type LenderUpdate,
  type ReportRequest,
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

/**
 * True if a secret (the broker's API key) may be sent to this API address:
 * only over HTTPS, or to this computer during development (http://localhost).
 */
export function isSafeForSecrets(apiUrl: string): boolean {
  try {
    const { protocol, hostname } = new URL(apiUrl);
    if (protocol === 'https:') return true;
    return protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  } catch {
    return false;
  }
}

/** Refuses to send a key over an unencrypted connection (e.g. a mistyped http:// API address). */
function assertSafeForKey(): void {
  if (!isSafeForSecrets(API_URL)) {
    throw new ApiError(
      'For your safety, your API key is only sent over a secure (HTTPS) connection.',
      0,
      [],
      'insecure_transport',
    );
  }
}

/** Sends the request; network failures and timeouts become a readable ApiError. */
async function send(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'TimeoutError') {
      throw new ApiError('That took too long. Please try again.', 0, [], 'timeout');
    }
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
}

/** Turns an error response (always JSON from this API) into an ApiError a user can read. */
async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  if (response.status === 400 && isValidationError(body)) {
    return new ApiError('Some details need fixing.', 400, body.errors);
  }
  // A duplicate lender id or name: the message, plus the field so the form can mark it.
  if (response.status === 409 && isValidationError(body)) {
    return new ApiError(body.message, 409, body.errors);
  }
  // Admin token missing, wrong (401) or not configured on the server (403).
  if ((response.status === 401 || response.status === 403) && hasMessage(body)) {
    return new ApiError(body.message, response.status);
  }
  // Assistant errors carry their own readable message and a code.
  if (isAssistantError(body)) return new ApiError(body.message, response.status, [], body.code);
  if (response.status === 404) return new ApiError('That scenario no longer exists.', 404);
  return new ApiError('Something went wrong on our side. Please try again.', response.status);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await send(path, init);
  if (!response.ok) throw await toApiError(response);
  return (await response.json().catch(() => null)) as T;
}

/** The file name the server suggests in Content-Disposition, if any. */
function filenameFrom(response: Response): string | undefined {
  return /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1];
}

export const api = {
  /** The active lenders and their rules (GET /api/lenders). */
  lenders: () => request<LenderRules[]>('/lenders'),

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
  askAssistant: (body: AssistantChatRequest, anthropicKey?: string) => {
    if (anthropicKey) assertSafeForKey();
    return request<AssistantReply>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: anthropicKey ? { [ANTHROPIC_KEY_HEADER]: anthropicKey } : undefined,
      // Slightly longer than the server's own deadline, so the server's message wins.
      signal: AbortSignal.timeout(100_000),
    });
  },
  checkAnthropicKey: (anthropicKey: string) => {
    assertSafeForKey();
    return request<{ valid: boolean }>('/assistant/check-key', {
      method: 'POST',
      headers: { [ANTHROPIC_KEY_HEADER]: anthropicKey },
    });
  },

  /**
   * The comparison as a PDF, built and calculated by the server.
   * Returns the file and the name the server suggests for it.
   */
  downloadReport: async (body: ReportRequest): Promise<{ file: Blob; filename: string }> => {
    const response = await send('/reports/borrowing-power', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!response.ok) throw await toApiError(response);
    return {
      file: await response.blob(),
      filename: filenameFrom(response) ?? 'borrowing-power.pdf',
    };
  },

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
