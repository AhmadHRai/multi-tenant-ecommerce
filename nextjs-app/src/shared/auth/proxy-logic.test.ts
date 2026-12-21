import { describe, expect, it } from 'vitest';

import {
  coalesceRefresh,
  evaluateProxyRequest,
  extractSubdomain,
  isAccessTokenUsable,
  isJwtExpiredOrNearExpiry,
  resolveCookieDomain,
  shouldAttemptSilentRefresh,
  upsertCookieHeader,
} from './proxy-logic';
import { sanitizeRedirect } from './redirect';

describe('extractSubdomain', () => {
  it('extracts subdomain from *.localhost with port', () => {
    expect(extractSubdomain('demo-store.localhost:3001')).toBe('demo-store');
  });

  it('returns null for bare localhost', () => {
    expect(extractSubdomain('localhost:3001')).toBeNull();
  });

  it('returns null for www and reserved platform subdomains', () => {
    const reserved = [
      'www',
      'api',
      'auth',
      'static',
      'dashboard',
      'admin',
      'account',
      'cart',
      'checkout',
      'order-completed',
      'login',
      'register',
      '_next',
    ];
    for (const slug of reserved) {
      expect(extractSubdomain(`${slug}.localhost:3001`)).toBeNull();
      expect(extractSubdomain(`${slug}.mtecom.com`, 'mtecom.com')).toBeNull();
    }
  });

  it('extracts subdomain from production root domain', () => {
    expect(extractSubdomain('nordic-atelier.mtecom.com', 'mtecom.com')).toBe(
      'nordic-atelier'
    );
  });

  it('returns null for root domain on production domain', () => {
    expect(extractSubdomain('mtecom.com', 'mtecom.com')).toBeNull();
  });

  it('rejects nested multi-level subdomains and invalid DNS labels', () => {
    expect(extractSubdomain('a.b.mtecom.com', 'mtecom.com')).toBeNull();
    expect(extractSubdomain('-bad.localhost:3001')).toBeNull();
    expect(extractSubdomain('bad-.localhost:3001')).toBeNull();
    expect(extractSubdomain('bad%2fstore.localhost:3001')).toBeNull();
  });
});

describe('resolveCookieDomain', () => {
  it('returns localhost for localhost and *.localhost', () => {
    expect(resolveCookieDomain('localhost:3001')).toBe('localhost');
    expect(resolveCookieDomain('demo-store.localhost:3001')).toBe('localhost');
  });

  it('returns rootDomain for production root and subdomains', () => {
    expect(resolveCookieDomain('mtecom.com', 'mtecom.com')).toBe('mtecom.com');
    expect(resolveCookieDomain('shop.mtecom.com', 'mtecom.com')).toBe(
      'mtecom.com'
    );
  });

  it('returns undefined for unrelated hosts', () => {
    expect(resolveCookieDomain('127.0.0.1:3001', 'mtecom.com')).toBeUndefined();
  });
});

describe('evaluateProxyRequest', () => {
  it('rewrites vendor subdomain root path to /{slug}', () => {
    const decision = evaluateProxyRequest({
      hostHeader: 'demo-store.localhost:3001',
      pathname: '/',
      search: '',
      hasAccessToken: false,
      hasGuestId: false,
    });

    expect(decision).toEqual({
      action: 'rewrite',
      pathname: '/demo-store',
      subdomain: 'demo-store',
      setGuestCookie: true,
      cookieDomain: 'localhost',
    });
  });

  it('rewrites vendor subdomain product path to /{slug}/products', () => {
    const decision = evaluateProxyRequest({
      hostHeader: 'nordic-atelier.mtecom.com',
      pathname: '/products',
      search: '?sort=newest',
      hasAccessToken: false,
      hasGuestId: true,
      rootDomain: 'mtecom.com',
    });

    expect(decision).toEqual({
      action: 'rewrite',
      pathname: '/nordic-atelier/products',
      subdomain: 'nordic-atelier',
      setGuestCookie: false,
      cookieDomain: 'mtecom.com',
    });
  });

  it('does NOT rewrite reserved subdomain hosts like dashboard.localhost into /dashboard', () => {
    const decision = evaluateProxyRequest({
      hostHeader: 'dashboard.localhost:3001',
      pathname: '/',
      search: '',
      hasAccessToken: false,
      hasGuestId: true,
    });

    expect(decision.action).toBe('next');
  });

  it('does NOT rewrite platform paths on vendor subdomains (/cart, /order-completed, /dashboard, /admin, /account)', () => {
    const platformPaths = [
      '/cart',
      '/order-completed',
      '/dashboard/orders',
      '/admin/vendors',
      '/account/orders',
      '/checkout',
      '/api/media/test.png',
    ];

    for (const pathname of platformPaths) {
      const decision = evaluateProxyRequest({
        hostHeader: 'demo-store.localhost:3001',
        pathname,
        search: '',
        hasAccessToken: true,
        hasGuestId: true,
      });

      expect(decision.action).toBe('next');
    }
  });

  it('redirects unauthenticated requests to protected routes to /login?redirect=...', () => {
    for (const pathname of ['/account', '/checkout', '/dashboard', '/admin']) {
      const decision = evaluateProxyRequest({
        hostHeader: 'localhost:3001',
        pathname,
        search: '?tab=orders',
        hasAccessToken: false,
        hasGuestId: true,
      });

      expect(decision).toEqual({
        action: 'redirect',
        pathname: '/login',
        searchParams: { redirect: `${pathname}?tab=orders` },
        setGuestCookie: false,
        cookieDomain: 'localhost',
      });
    }
  });

  it('allows /login and /register through proxy even if an access_token cookie is present (verified server-side to avoid redirect loops)', () => {
    for (const pathname of ['/login', '/register']) {
      const decision = evaluateProxyRequest({
        hostHeader: 'localhost:3001',
        pathname,
        search: '',
        hasAccessToken: true,
        hasGuestId: true,
      });

      expect(decision).toEqual({
        action: 'next',
        setGuestCookie: false,
        cookieDomain: 'localhost',
      });
    }
  });

  it('sets guest_id cookie when absent on root marketplace requests', () => {
    const decision = evaluateProxyRequest({
      hostHeader: 'localhost:3001',
      pathname: '/products',
      search: '',
      hasAccessToken: false,
      hasGuestId: false,
    });

    expect(decision).toEqual({
      action: 'next',
      setGuestCookie: true,
      cookieDomain: 'localhost',
    });
  });
});

describe('sanitizeRedirect', () => {
  it('preserves valid relative paths and query strings', () => {
    expect(sanitizeRedirect('/checkout?step=2')).toBe('/checkout?step=2');
    expect(sanitizeRedirect('/dashboard/orders')).toBe('/dashboard/orders');
  });

  it('blocks external URLs, protocol-relative URLs, backslash bypasses, and auth self-redirects', () => {
    expect(sanitizeRedirect('https://evil.com')).toBe('/account');
    expect(sanitizeRedirect('//evil.com')).toBe('/account');
    expect(sanitizeRedirect('/\\evil.com')).toBe('/account');
    expect(sanitizeRedirect('/login')).toBe('/account');
    expect(sanitizeRedirect('/register?foo=1')).toBe('/account');
    expect(sanitizeRedirect('')).toBe('/account');
  });
});

function makeJwtWithExp(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url'
  );
  const payload = Buffer.from(JSON.stringify({ sub: 'u1', exp: expSeconds })).toString(
    'base64url'
  );
  return `${header}.${payload}.sig`;
}

describe('silent refresh helpers', () => {
  it('detects expired, near-expiry, and malformed JWTs', () => {
    const now = 1_700_000_000;
    expect(isJwtExpiredOrNearExpiry('not-a-jwt', now)).toBe(true);
    expect(isJwtExpiredOrNearExpiry(makeJwtWithExp(now - 10), now)).toBe(true);
    expect(isJwtExpiredOrNearExpiry(makeJwtWithExp(now + 10), now, 15)).toBe(true);
    expect(isJwtExpiredOrNearExpiry(makeJwtWithExp(now + 120), now, 15)).toBe(false);
  });

  it('determines when silent refresh should run', () => {
    const now = 1_700_000_000;
    expect(
      shouldAttemptSilentRefresh({
        accessToken: undefined,
        hasRefreshToken: false,
        nowSeconds: now,
      })
    ).toBe(false);
    expect(
      shouldAttemptSilentRefresh({
        accessToken: undefined,
        hasRefreshToken: true,
        nowSeconds: now,
      })
    ).toBe(true);
    expect(
      shouldAttemptSilentRefresh({
        accessToken: makeJwtWithExp(now - 1),
        hasRefreshToken: true,
        nowSeconds: now,
      })
    ).toBe(true);
    expect(
      shouldAttemptSilentRefresh({
        accessToken: makeJwtWithExp(now + 300),
        hasRefreshToken: true,
        nowSeconds: now,
      })
    ).toBe(false);
  });

  it('upserts and deletes cookies in forwarded Cookie header', () => {
    const updated = upsertCookieHeader('guest_id=g1; access_token=old', {
      access_token: 'new-access',
      refresh_token: 'new-refresh',
    });
    expect(updated).toBe(
      'guest_id=g1; access_token=new-access; refresh_token=new-refresh'
    );

    const cleared = upsertCookieHeader(updated, {
      access_token: null,
      refresh_token: null,
    });
    expect(cleared).toBe('guest_id=g1');
  });

  it('coalesces concurrent refresh calls for the same refresh token', async () => {
    let calls = 0;
    const task = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 10));
      return 'fresh-token';
    };

    const [a, b, c] = await Promise.all([
      coalesceRefresh('rt-1', task),
      coalesceRefresh('rt-1', task),
      coalesceRefresh('rt-1', task),
    ]);

    expect(calls).toBe(1);
    expect([a, b, c]).toEqual(['fresh-token', 'fresh-token', 'fresh-token']);
  });

  it('checks strict expiry with isAccessTokenUsable', () => {
    const now = 1_700_000_000;
    expect(isAccessTokenUsable(undefined, now)).toBe(false);
    expect(isAccessTokenUsable('bad-jwt', now)).toBe(false);
    expect(isAccessTokenUsable(makeJwtWithExp(now), now)).toBe(false);
    expect(isAccessTokenUsable(makeJwtWithExp(now - 5), now)).toBe(false);
    // Near-expiry (5s left) is still usable if silent refresh conflicts/errors
    expect(isAccessTokenUsable(makeJwtWithExp(now + 5), now)).toBe(true);
  });
});
