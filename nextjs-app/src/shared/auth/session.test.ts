// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignJWT } from 'jose';

vi.mock('server-only', () => ({}));

const { JWT_SECRET_BYTES, mockCookieGet, mockHeadersGet } = vi.hoisted(() => ({
  JWT_SECRET_BYTES: new TextEncoder().encode(
    'super-secret-hs256-signing-key-for-tests'
  ),
  mockCookieGet: vi.fn<(name: string) => { value: string } | undefined>(),
  mockHeadersGet: vi.fn<(name: string) => string | null>(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
  })),
  headers: vi.fn(async () => ({
    get: mockHeadersGet,
  })),
}));

vi.mock('@/shared/env', () => ({
  env: {
    jwtSecretBytes: JWT_SECRET_BYTES,
  },
}));

import {
  ACCESS_TOKEN_COOKIE,
  PATHNAME_HEADER,
} from '@/shared/auth/cookie-names';
import {
  getAccessToken,
  getCurrentPath,
  getSession,
  verifyAccessToken,
} from '@/shared/auth/session';

async function signTestToken(
  payload: Record<string, unknown>,
  options: {
    secret?: Uint8Array;
    alg?: string;
    expiresIn?: string | number;
  } = {}
): Promise<string> {
  const jwt = new SignJWT(payload)
    .setProtectedHeader({ alg: options.alg ?? 'HS256' })
    .setIssuedAt();

  if (options.expiresIn !== undefined) {
    jwt.setExpirationTime(options.expiresIn);
  } else {
    jwt.setExpirationTime('1h');
  }

  return jwt.sign(options.secret ?? JWT_SECRET_BYTES);
}

describe('shared/auth/session', () => {
  beforeEach(() => {
    mockCookieGet.mockReset();
    mockHeadersGet.mockReset();
  });

  describe('verifyAccessToken', () => {
    it('verifies a valid HS256 JWT and maps claims to SessionUser', async () => {
      const token = await signTestToken({
        sub: 'user-123',
        email: 'admin@mtecom.com',
        name: 'Platform Admin',
        role: 'platform_admin',
      });

      await expect(verifyAccessToken(token)).resolves.toEqual({
        id: 'user-123',
        email: 'admin@mtecom.com',
        name: 'Platform Admin',
        platformRole: 'platform_admin',
      });
    });

    it('defaults optional name claim to empty string', async () => {
      const token = await signTestToken({
        sub: 'user-456',
        email: 'buyer@mtecom.com',
        role: 'buyer',
      });

      await expect(verifyAccessToken(token)).resolves.toEqual({
        id: 'user-456',
        email: 'buyer@mtecom.com',
        name: '',
        platformRole: 'buyer',
      });
    });

    it('returns null for empty, malformed, or unsigned (alg=none) tokens', async () => {
      await expect(verifyAccessToken('')).resolves.toBeNull();
      await expect(verifyAccessToken('not-a-jwt')).resolves.toBeNull();

      const header = Buffer.from(
        JSON.stringify({ alg: 'none', typ: 'JWT' })
      ).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({
          sub: 'user-1',
          email: 'attacker@evil.com',
          role: 'platform_admin',
        })
      ).toString('base64url');
      await expect(verifyAccessToken(`${header}.${payload}.`)).resolves.toBeNull();
    });

    it('returns null when signed with a wrong secret or wrong algorithm', async () => {
      const wrongSecretToken = await signTestToken(
        {
          sub: 'user-1',
          email: 'buyer@mtecom.com',
          role: 'buyer',
        },
        { secret: new TextEncoder().encode('wrong-secret-key-at-least-16') }
      );
      await expect(verifyAccessToken(wrongSecretToken)).resolves.toBeNull();

      const hs384Token = await signTestToken(
        {
          sub: 'user-1',
          email: 'buyer@mtecom.com',
          role: 'buyer',
        },
        { alg: 'HS384' }
      );
      await expect(verifyAccessToken(hs384Token)).resolves.toBeNull();
    });

    it('returns null when token is expired', async () => {
      const expiredToken = await signTestToken(
        {
          sub: 'user-1',
          email: 'buyer@mtecom.com',
          role: 'buyer',
        },
        { expiresIn: Math.floor(Date.now() / 1000) - 60 }
      );

      await expect(verifyAccessToken(expiredToken)).resolves.toBeNull();
    });

    it('returns null when payload fails Zod schema validation', async () => {
      const invalidRole = await signTestToken({
        sub: 'user-1',
        email: 'buyer@mtecom.com',
        role: 'superadmin',
      });
      await expect(verifyAccessToken(invalidRole)).resolves.toBeNull();

      const invalidEmail = await signTestToken({
        sub: 'user-1',
        email: 'not-an-email',
        role: 'buyer',
      });
      await expect(verifyAccessToken(invalidEmail)).resolves.toBeNull();

      const missingSub = await signTestToken({
        email: 'buyer@mtecom.com',
        role: 'buyer',
      });
      await expect(verifyAccessToken(missingSub)).resolves.toBeNull();
    });
  });

  describe('getAccessToken & getSession', () => {
    it('hydrates SessionUser from access_token cookie', async () => {
      const token = await signTestToken({
        sub: 'user-789',
        email: 'ops@mtecom.com',
        name: 'Ops User',
        role: 'platform_ops',
      });
      mockCookieGet.mockImplementation((name) =>
        name === ACCESS_TOKEN_COOKIE ? { value: token } : undefined
      );

      await expect(getAccessToken()).resolves.toBe(token);
      await expect(getSession()).resolves.toEqual({
        id: 'user-789',
        email: 'ops@mtecom.com',
        name: 'Ops User',
        platformRole: 'platform_ops',
      });
    });

    it('returns null when access_token cookie is absent or invalid', async () => {
      mockCookieGet.mockReturnValue(undefined);
      await expect(getAccessToken()).resolves.toBeNull();
      await expect(getSession()).resolves.toBeNull();

      mockCookieGet.mockReturnValue({ value: 'corrupted.jwt.token' });
      await expect(getSession()).resolves.toBeNull();
    });
  });

  describe('getCurrentPath', () => {
    it('returns x-pathname header when present and defaults to /account', async () => {
      mockHeadersGet.mockImplementation((name) =>
        name === PATHNAME_HEADER ? '/dashboard/orders' : null
      );
      await expect(getCurrentPath()).resolves.toBe('/dashboard/orders');

      mockHeadersGet.mockReturnValue(null);
      await expect(getCurrentPath()).resolves.toBe('/account');
    });
  });
});
