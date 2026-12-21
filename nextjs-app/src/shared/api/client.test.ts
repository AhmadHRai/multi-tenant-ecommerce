import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { mockCookiesFn, mockResolveBffForwardHeaders, mockEnv } = vi.hoisted(
  () => ({
    mockCookiesFn: vi.fn<
      () => Promise<{ get: (name: string) => { value: string } | undefined }>
    >(),
    mockResolveBffForwardHeaders: vi.fn<
      () => Promise<Record<string, string>>
    >(),
    mockEnv: {
      nestjsApiUrl: 'https://api.internal.example',
    },
  })
);

vi.mock('next/headers', () => ({
  cookies: () => mockCookiesFn(),
}));

vi.mock('@/shared/api/bff-headers', () => ({
  resolveBffForwardHeaders: () => mockResolveBffForwardHeaders(),
}));

vi.mock('@/shared/env', () => ({
  env: mockEnv,
}));

import {
  ACCESS_TOKEN_COOKIE,
  ACTIVE_VENDOR_COOKIE,
  GUEST_ID_COOKIE,
} from '@/shared/auth/cookie-names';
import { createServerApiClient } from '@/shared/api/client';

function createCookieStore(entries: Record<string, string>) {
  return {
    get: (name: string) =>
      name in entries ? { value: entries[name] as string } : undefined,
  };
}

describe('createServerApiClient', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockCookiesFn.mockReset();
    mockResolveBffForwardHeaders.mockReset();
    mockResolveBffForwardHeaders.mockResolvedValue({
      'x-bff-secret': 'bff-secret',
    });
    mockCookiesFn.mockResolvedValue(
      createCookieStore({
        [ACCESS_TOKEN_COOKIE]: 'cookie-access-token',
        [GUEST_ID_COOKIE]: 'cookie-guest-id',
        [ACTIVE_VENDOR_COOKIE]: 'cookie-vendor-id',
      })
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('injects cookie-derived auth, guest, vendor, BFF, and correlation headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock;

    const client = await createServerApiClient();
    await client.GET('/v1/vendors/me');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [request, init] = fetchMock.mock.calls[0] as [Request, RequestInit];

    expect(request.url).toBe('https://api.internal.example/v1/vendors/me');
    expect(request.headers.get('authorization')).toBe(
      'Bearer cookie-access-token'
    );
    expect(request.headers.get('x-guest-id')).toBe('cookie-guest-id');
    expect(request.headers.get('x-vendor-id')).toBe('cookie-vendor-id');
    expect(request.headers.get('x-bff-secret')).toBe('bff-secret');
    expect(request.headers.get('x-correlation-id')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(init.cache).toBe('no-store');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('omits headers when explicit null overrides are provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock;

    const client = await createServerApiClient({
      accessToken: null,
      guestId: null,
      vendorId: null,
    });
    await client.GET('/v1/vendors/me');

    const [request] = fetchMock.mock.calls[0] as [Request];
    expect(request.headers.get('authorization')).toBeNull();
    expect(request.headers.get('x-guest-id')).toBeNull();
    expect(request.headers.get('x-vendor-id')).toBeNull();
    expect(request.headers.get('x-bff-secret')).toBe('bff-secret');
  });

  it('uses explicit string overrides and injects Idempotency-Key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock;

    const client = await createServerApiClient({
      accessToken: 'override-token',
      guestId: 'override-guest',
      vendorId: 'override-vendor',
      idempotencyKey: 'idem-12345',
    });
    await client.GET('/v1/vendors/me');

    const [request] = fetchMock.mock.calls[0] as [Request];
    expect(request.headers.get('authorization')).toBe('Bearer override-token');
    expect(request.headers.get('x-guest-id')).toBe('override-guest');
    expect(request.headers.get('x-vendor-id')).toBe('override-vendor');
    expect(request.headers.get('idempotency-key')).toBe('idem-12345');
  });

  it('skips reading cookies completely when skipCookies is true', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock;

    const client = await createServerApiClient({
      skipCookies: true,
      accessToken: 'explicit-only-token',
    });
    await client.GET('/v1/vendors/me');

    expect(mockCookiesFn).not.toHaveBeenCalled();
    const [request] = fetchMock.mock.calls[0] as [Request];
    expect(request.headers.get('authorization')).toBe(
      'Bearer explicit-only-token'
    );
    expect(request.headers.get('x-guest-id')).toBeNull();
    expect(request.headers.get('x-vendor-id')).toBeNull();
  });

  it('degrades gracefully when cookies() throws outside request context', async () => {
    mockCookiesFn.mockRejectedValue(new Error('Outside request context'));
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock;

    const client = await createServerApiClient();
    await client.GET('/v1/vendors/me');

    const [request] = fetchMock.mock.calls[0] as [Request];
    expect(request.headers.get('authorization')).toBeNull();
    expect(request.headers.get('x-guest-id')).toBeNull();
    expect(request.headers.get('x-vendor-id')).toBeNull();
    expect(request.headers.get('x-bff-secret')).toBe('bff-secret');
  });

  it('preserves caller-supplied x-correlation-id without overwriting it', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock;

    const client = await createServerApiClient();
    await client.GET('/v1/vendors/me', {
      headers: { 'x-correlation-id': 'caller-corr-id-99' },
    });

    const [request] = fetchMock.mock.calls[0] as [Request];
    expect(request.headers.get('x-correlation-id')).toBe('caller-corr-id-99');
  });

  it('composes caller AbortSignal with timeout signal via AbortSignal.any', async () => {
    let capturedSignal: AbortSignal | null | undefined;
    const fetchMock = vi
      .fn()
      .mockImplementation((_req: Request, init?: RequestInit) => {
        capturedSignal = init?.signal;
        return Promise.resolve(
          new Response(JSON.stringify({}), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        );
      });
    global.fetch = fetchMock;

    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const controller = new AbortController();

    const client = await createServerApiClient({ timeoutMs: 2_500 });
    await client.GET('/v1/vendors/me', { signal: controller.signal });

    expect(timeoutSpy).toHaveBeenCalledWith(2_500);
    expect(capturedSignal).toBeInstanceOf(AbortSignal);
    expect(capturedSignal?.aborted).toBe(false);

    controller.abort(new Error('Caller cancelled'));
    expect(capturedSignal?.aborted).toBe(true);
  });
});
