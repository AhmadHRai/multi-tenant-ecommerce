import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { mockCookieSet, mockHeadersGet, mockEnv } = vi.hoisted(() => ({
  mockCookieSet: vi.fn(),
  mockHeadersGet: vi.fn<(name: string) => string | null>(),
  mockEnv: {
    rootDomain: 'mtecom.com' as string | undefined,
    isProduction: false,
  },
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    set: mockCookieSet,
  })),
  headers: vi.fn(async () => ({
    get: mockHeadersGet,
  })),
}));

vi.mock('@/shared/env', () => ({
  env: mockEnv,
}));

import {
  ACCESS_TOKEN_COOKIE,
  ACTIVE_VENDOR_COOKIE,
  GUEST_ID_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from '@/shared/auth/cookie-names';
import {
  ACCESS_TOKEN_COOKIE_MAX_AGE,
  ACTIVE_VENDOR_COOKIE_MAX_AGE,
  GUEST_ID_COOKIE_MAX_AGE,
  REFRESH_TOKEN_COOKIE_MAX_AGE,
  buildAuthCookieOptions,
  clearAccessTokenCookie,
  clearActiveVendorCookie,
  clearGuestIdCookie,
  clearRefreshTokenCookie,
  getRequestCookieDomain,
  setAccessTokenCookie,
  setActiveVendorCookie,
  setGuestIdCookie,
  setRefreshTokenCookie,
} from '@/shared/auth/cookies';

describe('shared/auth/cookies', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    mockCookieSet.mockReset();
    mockHeadersGet.mockReset();
    mockHeadersGet.mockReturnValue('localhost:3001');
    mockEnv.rootDomain = 'mtecom.com';
    mockEnv.isProduction = false;
  });

  afterEach(() => {
    vi.stubEnv('NODE_ENV', originalNodeEnv ?? 'test');
    vi.unstubAllEnvs();
  });

  describe('TTL constants', () => {
    it('defines expected cookie max-age durations in seconds', () => {
      expect(ACCESS_TOKEN_COOKIE_MAX_AGE).toBe(60 * 60 * 24 * 7);
      expect(REFRESH_TOKEN_COOKIE_MAX_AGE).toBe(60 * 60 * 24 * 30);
      expect(ACTIVE_VENDOR_COOKIE_MAX_AGE).toBe(60 * 60 * 24 * 30);
      expect(GUEST_ID_COOKIE_MAX_AGE).toBe(60 * 60 * 24 * 365);
    });
  });

  describe('buildAuthCookieOptions', () => {
    it('builds HttpOnly Lax root-path options with secure=true in production', () => {
      vi.stubEnv('NODE_ENV', 'production');

      const opts = buildAuthCookieOptions({
        domain: 'mtecom.com',
        maxAge: 3600,
      });

      expect(opts).toEqual({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        domain: 'mtecom.com',
        maxAge: 3600,
      });
    });

    it('sets secure=false in development when not explicitly overridden', () => {
      vi.stubEnv('NODE_ENV', 'development');

      const opts = buildAuthCookieOptions({
        domain: 'localhost',
        maxAge: 900,
      });

      expect(opts).toEqual({
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        domain: 'localhost',
        maxAge: 900,
      });
    });

    it('honors explicit secure override regardless of NODE_ENV', () => {
      vi.stubEnv('NODE_ENV', 'production');
      expect(
        buildAuthCookieOptions({
          domain: undefined,
          maxAge: 60,
          secure: false,
        }).secure
      ).toBe(false);

      vi.stubEnv('NODE_ENV', 'development');
      expect(
        buildAuthCookieOptions({
          domain: undefined,
          maxAge: 60,
          secure: true,
        }).secure
      ).toBe(true);
    });
  });

  describe('getRequestCookieDomain', () => {
    it('resolves localhost for localhost and tenant subdomains in dev', async () => {
      mockHeadersGet.mockReturnValue('demo-shop.localhost:3001');
      await expect(getRequestCookieDomain()).resolves.toBe('localhost');
    });

    it('resolves configured rootDomain for apex and tenant subdomains', async () => {
      mockHeadersGet.mockReturnValue('store-a.mtecom.com');
      await expect(getRequestCookieDomain()).resolves.toBe('mtecom.com');
    });

    it('returns undefined when host header is missing or unrelated', async () => {
      mockHeadersGet.mockReturnValue(null);
      await expect(getRequestCookieDomain()).resolves.toBeUndefined();

      mockHeadersGet.mockReturnValue('127.0.0.1:3001');
      await expect(getRequestCookieDomain()).resolves.toBeUndefined();
    });
  });

  describe('cookie setters and clearers', () => {
    it('sets access, refresh, guest, and active vendor cookies with expected TTLs and production flags', async () => {
      mockEnv.isProduction = true;
      mockHeadersGet.mockReturnValue('shop.mtecom.com');

      await setAccessTokenCookie('acc-jwt');
      await setRefreshTokenCookie('ref-tok');
      await setGuestIdCookie('guest-uuid');
      await setActiveVendorCookie('vendor-42');

      expect(mockCookieSet).toHaveBeenNthCalledWith(
        1,
        ACCESS_TOKEN_COOKIE,
        'acc-jwt',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/',
          domain: 'mtecom.com',
          maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE,
        }
      );
      expect(mockCookieSet).toHaveBeenNthCalledWith(
        2,
        REFRESH_TOKEN_COOKIE,
        'ref-tok',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/',
          domain: 'mtecom.com',
          maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE,
        }
      );
      expect(mockCookieSet).toHaveBeenNthCalledWith(
        3,
        GUEST_ID_COOKIE,
        'guest-uuid',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/',
          domain: 'mtecom.com',
          maxAge: GUEST_ID_COOKIE_MAX_AGE,
        }
      );
      expect(mockCookieSet).toHaveBeenNthCalledWith(
        4,
        ACTIVE_VENDOR_COOKIE,
        'vendor-42',
        {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/',
          domain: 'mtecom.com',
          maxAge: ACTIVE_VENDOR_COOKIE_MAX_AGE,
        }
      );
    });

    it('clears auth and vendor cookies atomically with empty value and maxAge=0 on logout', async () => {
      mockEnv.isProduction = false;
      mockHeadersGet.mockReturnValue('localhost:3001');

      await Promise.all([
        clearAccessTokenCookie(),
        clearRefreshTokenCookie(),
        clearActiveVendorCookie(),
        clearGuestIdCookie(),
      ]);

      const expectedClearOpts = {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        domain: 'localhost',
        maxAge: 0,
      };

      expect(mockCookieSet).toHaveBeenCalledTimes(4);
      expect(mockCookieSet).toHaveBeenCalledWith(
        ACCESS_TOKEN_COOKIE,
        '',
        expectedClearOpts
      );
      expect(mockCookieSet).toHaveBeenCalledWith(
        REFRESH_TOKEN_COOKIE,
        '',
        expectedClearOpts
      );
      expect(mockCookieSet).toHaveBeenCalledWith(
        ACTIVE_VENDOR_COOKIE,
        '',
        expectedClearOpts
      );
      expect(mockCookieSet).toHaveBeenCalledWith(
        GUEST_ID_COOKIE,
        '',
        expectedClearOpts
      );
    });
  });
});
