import { describe, expect, it } from 'vitest';

import {
  emptyPaginatedEnvelope,
  normalizePaginationMeta,
  unwrapPaginatedEnvelope,
  unwrapPaginatedList,
} from '@/shared/http/paged';

describe('shared paginated envelope helpers', () => {
  it('unwraps canonical { data, meta } payloads', () => {
    const result = unwrapPaginatedEnvelope<{ id: string }>({
      data: [{ id: '1' }, { id: '2' }],
      meta: { total: 25, page: 2, limit: 10, totalPages: 3 },
    });

    expect(result).toEqual({
      data: [{ id: '1' }, { id: '2' }],
      meta: { total: 25, page: 2, limit: 10, totalPages: 3 },
    });
    expect(
      unwrapPaginatedList<{ id: string }>({
        data: [{ id: '1' }],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      })
    ).toEqual([{ id: '1' }]);
  });

  it('derives missing meta fields from data length and fallbacks', () => {
    const result = unwrapPaginatedEnvelope<{ id: string }>(
      { data: [{ id: '1' }, { id: '2' }] },
      3,
      10
    );

    expect(result).toEqual({
      data: [{ id: '1' }, { id: '2' }],
      meta: { total: 2, page: 3, limit: 10, totalPages: 1 },
    });
  });

  it('rejects legacy { items } and bare array payloads with empty fallback', () => {
    expect(unwrapPaginatedEnvelope([{ id: '1' }], 2, 15)).toEqual(
      emptyPaginatedEnvelope(2, 15)
    );
    expect(
      unwrapPaginatedEnvelope(
        { items: [{ id: '1' }], total: 1, page: 2, limit: 15, totalPages: 1 },
        2,
        15
      )
    ).toEqual(emptyPaginatedEnvelope(2, 15));
    expect(unwrapPaginatedList([{ id: '1' }])).toEqual([]);
    expect(unwrapPaginatedList({ items: [{ id: '1' }] })).toEqual([]);
  });

  it('handles malformed payloads and clamps meta values', () => {
    expect(unwrapPaginatedEnvelope(null, 1, 20)).toEqual({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    expect(
      normalizePaginationMeta({ total: -5, page: 0, limit: 0, totalPages: 0 })
    ).toEqual({
      total: 0,
      page: 1,
      limit: 1,
      totalPages: 1,
    });
  });
});
