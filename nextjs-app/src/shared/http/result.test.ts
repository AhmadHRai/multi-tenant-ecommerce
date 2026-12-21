import { describe, expect, it } from 'vitest';

import { err, ok, type ActionResult } from '@/shared/http/result';

describe('shared/http/result', () => {
  it('creates a success ActionResult with ok()', () => {
    const res = ok({ id: 'order-1', total: 42 });

    expect(res).toEqual({
      ok: true,
      data: { id: 'order-1', total: 42 },
    });
  });

  it('supports null and primitive payloads in ok()', () => {
    expect(ok(null)).toEqual({ ok: true, data: null });
    expect(ok(0)).toEqual({ ok: true, data: 0 });
    expect(ok(false)).toEqual({ ok: true, data: false });
  });

  it('creates a failure ActionResult with err() without optional metadata', () => {
    const res = err('Something went wrong');

    expect(res).toEqual({
      ok: false,
      error: 'Something went wrong',
      status: undefined,
      fieldErrors: undefined,
    });
  });

  it('creates a failure ActionResult with status and fieldErrors', () => {
    const res = err('Validation failed', {
      status: 422,
      fieldErrors: {
        email: ['Must be a valid email'],
        password: ['Too short', 'Needs a number'],
      },
    });

    expect(res).toEqual({
      ok: false,
      error: 'Validation failed',
      status: 422,
      fieldErrors: {
        email: ['Must be a valid email'],
        password: ['Too short', 'Needs a number'],
      },
    });
  });

  it('narrows discriminated union branches cleanly', () => {
    const results: ActionResult<number>[] = [
      ok(10),
      err('Not found', { status: 404 }),
    ];

    const summary = results.map((result) =>
      result.ok ? `value:${result.data}` : `error:${result.status ?? 0}:${result.error}`
    );

    expect(summary).toEqual(['value:10', 'error:404:Not found']);
  });
});
