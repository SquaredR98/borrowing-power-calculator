import type {
  BorrowingComparison,
  ClientInput,
  FieldError,
  SaveScenarioRequest,
  Scenario,
  ScenarioSummary,
  ValidationErrorResponse,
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
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isValidationError(body: unknown): body is ValidationErrorResponse {
  return typeof body === 'object' && body !== null && Array.isArray((body as ValidationErrorResponse).errors);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;

  if (response.status === 400 && isValidationError(body)) {
    throw new ApiError('Some details need fixing.', 400, body.errors);
  }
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
    request<Scenario>(`/scenarios/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteScenario: (id: string) =>
    request<void>(`/scenarios/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
