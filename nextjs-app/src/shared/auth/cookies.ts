import 'server-only';

import { cookies, headers } from 'next/headers';

import { env } from '@/shared/env';
import {
  ACCESS_TOKEN_COOKIE,
  ACTIVE_VENDOR_COOKIE,
  GUEST_ID_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from '@/shared/auth/cookie-names';
import { resolveCookieDomain } from '@/shared/auth/proxy-logic';

export const ACCESS_TOKEN_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
export const REFRESH_TOKEN_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
export const ACTIVE_VENDOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
export const GUEST_ID_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export interface AuthCookieOptionsInput {
  readonly domain: string | undefined;
  readonly maxAge: number;
  readonly secure?: boolean;
}

export interface AuthCookieOptions {
  readonly httpOnly: true;
  readonly secure: boolean;
  readonly sameSite: 'lax';
  readonly path: '/';
  readonly domain: string | undefined;
  readonly maxAge: number;
}

/** Builds standardized HttpOnly cookie attributes shared across Server Actions and Proxy. */
export function buildAuthCookieOptions(
  input: AuthCookieOptionsInput
): AuthCookieOptions {
  return {
    httpOnly: true,
    secure: input.secure ?? process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    domain: input.domain,
    maxAge: input.maxAge,
  };
}

export async function getRequestCookieDomain(): Promise<string | undefined> {
  const headerStore = await headers();
  const host = headerStore.get('host') ?? '';
  return resolveCookieDomain(host, env.rootDomain);
}

async function writeRequestCookie(
  name: string,
  value: string,
  maxAge: number
): Promise<void> {
  const [cookieStore, domain] = await Promise.all([
    cookies(),
    getRequestCookieDomain(),
  ]);

  cookieStore.set(
    name,
    value,
    buildAuthCookieOptions({ domain, maxAge, secure: env.isProduction })
  );
}

export function setAccessTokenCookie(token: string): Promise<void> {
  return writeRequestCookie(
    ACCESS_TOKEN_COOKIE,
    token,
    ACCESS_TOKEN_COOKIE_MAX_AGE
  );
}

export function clearAccessTokenCookie(): Promise<void> {
  return writeRequestCookie(ACCESS_TOKEN_COOKIE, '', 0);
}

export function setRefreshTokenCookie(token: string): Promise<void> {
  return writeRequestCookie(
    REFRESH_TOKEN_COOKIE,
    token,
    REFRESH_TOKEN_COOKIE_MAX_AGE
  );
}

export function clearRefreshTokenCookie(): Promise<void> {
  return writeRequestCookie(REFRESH_TOKEN_COOKIE, '', 0);
}

export function setGuestIdCookie(guestId: string): Promise<void> {
  return writeRequestCookie(
    GUEST_ID_COOKIE,
    guestId,
    GUEST_ID_COOKIE_MAX_AGE
  );
}

export function clearGuestIdCookie(): Promise<void> {
  return writeRequestCookie(GUEST_ID_COOKIE, '', 0);
}

export function setActiveVendorCookie(vendorId: string): Promise<void> {
  return writeRequestCookie(
    ACTIVE_VENDOR_COOKIE,
    vendorId,
    ACTIVE_VENDOR_COOKIE_MAX_AGE
  );
}

export function clearActiveVendorCookie(): Promise<void> {
  return writeRequestCookie(ACTIVE_VENDOR_COOKIE, '', 0);
}
