import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { NextRequest } from 'next/server';

import proxy from '@/proxy';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from '@/shared/auth/cookie-names';
import {
  clearRecentRefreshCacheForTests,
  performSilentRefresh,
} from '@/shared/auth/refresh';

function makeJwtWithExp(expSeconds: number): string {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  ).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ sub: 'u1', exp: expSeconds })
  ).toString('base64url');
  return `${header}.${payload}.sig`;
}

describe('performSilentRefresh & proxy expired/409 handling', () => {
  const origEnv = { ...process.env };
  const origFetch = global.fetch;

  beforeEach(() => {
    clearRecentRefreshCacheForTests();
    process.env.NESTJS_API_URL = 'http://localhost:3000';
    process.env.JWT_SECRET = 'super-secret-jwt-value';
    process.env.INTERNAL_BFF_SECRET = 'bff-secret-value';
  });

  afterEach(() => {
    process.env = { ...origEnv };
    global.fetch = origFetch;
    vi.restoreAllMocks();
  });

  it('forwards x-bff-secret, omits spoofable x-forwarded-for by default, and caches recent rotation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'new-access',
          refresh_token: 'new-refresh',
          expires_in: 900,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    global.fetch = fetchMock;

    const incoming = new Headers({
      'x-forwarded-for': '203.0.113.42, 10.0.0.1',
    });

    const first = await performSilentRefresh('rt-initial', incoming);
    expect(first).toEqual({
      status: 'ok',
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      expiresIn: 900,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sentHeaders = init.headers as Record<string, string>;
    expect(sentHeaders['x-bff-secret']).toBe('bff-secret-value');
    expect(sentHeaders['x-forwarded-for']).toBeUndefined();

    // Immediate follow-up with the same old token resolves from recent-rotation cache without 409
    const second = await performSilentRefresh('rt-initial', incoming);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('forwards hop-stripped x-forwarded-for when TRUSTED_PROXY_HOPS > 0', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'new-access-2',
          refresh_token: 'new-refresh-2',
          expires_in: 900,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    global.fetch = fetchMock;

    const incoming = new Headers({
      'x-forwarded-for': '198.51.100.9, 203.0.113.42',
    });

    await performSilentRefresh('rt-trusted-hop', incoming);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sentHeaders = init.headers as Record<string, string>;
    expect(sentHeaders['x-forwarded-for']).toBe('203.0.113.42');
    expect(sentHeaders['x-real-ip']).toBe('203.0.113.42');
  });

  it('performs bounded retry on 409 Conflict and returns conflict when unresolved', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Conflict', { status: 409 }))
      .mockResolvedValueOnce(new Response('Conflict', { status: 409 }));
    global.fetch = fetchMock;

    const result = await performSilentRefresh('rt-conflict');
    expect(result).toEqual({ status: 'conflict' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('redirects protected route to /login when access_token is expired and refresh returns 409 conflict', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('Conflict', { status: 409 }));
    global.fetch = fetchMock;

    const expiredAccess = makeJwtWithExp(Math.floor(Date.now() / 1000) - 60);
    const req = new NextRequest('http://localhost:3001/dashboard/orders', {
      headers: {
        host: 'localhost:3001',
        cookie: `${ACCESS_TOKEN_COOKIE}=${expiredAccess}; ${REFRESH_TOKEN_COOKIE}=rt-stale`,
      },
    });

    const res = await proxy(req);
    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toBe(
      'http://localhost:3001/login?redirect=%2Fdashboard%2Forders'
    );
  });
});
