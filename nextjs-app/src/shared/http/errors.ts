export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, status: number, options?: { code?: string; details?: unknown }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.details = options?.details;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function extractErrorMessage(payload: unknown, fallback = 'An unexpected error occurred'): string {
  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload;
  }
  if (isRecord(payload)) {
    const message = payload.message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
    if (Array.isArray(message)) {
      const strings = message.filter((item): item is string => typeof item === 'string');
      if (strings.length > 0) {
        return strings.join('. ');
      }
    }
    if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
      return payload.error;
    }
  }
  return fallback;
}

export function normalizeApiError(status: number, payload: unknown): ApiError {
  const defaultByStatus: Record<number, string> = {
    400: 'Invalid request. Please check your input.',
    401: 'Please sign in to continue.',
    403: 'You do not have permission to perform this action.',
    404: 'The requested resource was not found.',
    409: 'This action conflicts with the current state.',
    422: 'The submitted data could not be processed.',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'A server error occurred. Please try again shortly.',
  };

  const fallback = defaultByStatus[status] ?? 'An unexpected error occurred.';
  const message = extractErrorMessage(payload, fallback);
  const code = isRecord(payload) && typeof payload.code === 'string' ? payload.code : undefined;

  return new ApiError(message, status, { code, details: payload });
}
