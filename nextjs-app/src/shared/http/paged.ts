export interface PaginationMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

export interface PaginatedResponse<T> {
  readonly data: readonly T[];
  readonly meta: PaginationMeta;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function normalizePaginationMeta(
  meta:
    | {
        readonly total?: unknown;
        readonly page?: unknown;
        readonly limit?: unknown;
        readonly totalPages?: unknown;
      }
    | undefined,
  fallbackCount = 0,
  fallbackPage = 1,
  fallbackLimit = 20
): PaginationMeta {
  const total = Math.max(0, asFiniteNumber(meta?.total, fallbackCount));
  const page = Math.max(1, asFiniteNumber(meta?.page, fallbackPage));
  const limit = Math.max(1, asFiniteNumber(meta?.limit, fallbackLimit));
  const computedTotalPages = Math.max(1, Math.ceil(total / limit));
  const totalPages = Math.max(
    1,
    asFiniteNumber(meta?.totalPages, computedTotalPages)
  );

  return { total, page, limit, totalPages };
}

export function emptyPaginatedEnvelope<T>(
  page = 1,
  limit = 20
): PaginatedResponse<T> {
  return {
    data: [],
    meta: normalizePaginationMeta({ page, limit }, 0, page, limit),
  };
}

export function unwrapPaginatedEnvelope<T>(
  payload: unknown,
  fallbackPage = 1,
  fallbackLimit = 20
): PaginatedResponse<T> {
  if (isRecord(payload) && Array.isArray(payload.data)) {
    const items = payload.data as readonly T[];
    const meta = isRecord(payload.meta) ? payload.meta : undefined;
    return {
      data: items,
      meta: normalizePaginationMeta(
        meta,
        items.length,
        fallbackPage,
        fallbackLimit
      ),
    };
  }

  return emptyPaginatedEnvelope<T>(fallbackPage, fallbackLimit);
}

export function unwrapPaginatedList<T>(payload: unknown): readonly T[] {
  return unwrapPaginatedEnvelope<T>(payload).data;
}
