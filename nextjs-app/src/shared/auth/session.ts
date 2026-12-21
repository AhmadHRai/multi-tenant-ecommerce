import 'server-only';

import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { jwtVerify } from 'jose';
import { z } from 'zod';

import { env } from '@/shared/env';
import {
  ACCESS_TOKEN_COOKIE,
  PATHNAME_HEADER,
} from '@/shared/auth/cookie-names';

export const PLATFORM_ROLES = [
  'buyer',
  'platform_support',
  'platform_ops',
  'platform_admin',
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

const jwtPayloadSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  name: z.string().optional().default(''),
  role: z.enum(PLATFORM_ROLES),
});

export interface SessionUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly platformRole: PlatformRole;
}

/**
 * Cryptographically verifies a NestJS-signed HS256 JWT using `jose`.
 * Raw base64 decoding is never used.
 */
export async function verifyAccessToken(
  token: string
): Promise<SessionUser | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, env.jwtSecretBytes, {
      algorithms: ['HS256'],
    });
    const parsed = jwtPayloadSchema.safeParse(payload);
    if (!parsed.success) return null;

    return {
      id: parsed.data.sub,
      email: parsed.data.email,
      name: parsed.data.name,
      platformRole: parsed.data.role,
    };
  } catch {
    return null;
  }
}

export const getAccessToken = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
});

/**
 * Per-request cached verified session user.
 * Returns `null` if unauthenticated, expired, or signature is invalid.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = await getAccessToken();
  if (!token) return null;
  return verifyAccessToken(token);
});

export async function getCurrentPath(): Promise<string> {
  const headerStore = await headers();
  return headerStore.get(PATHNAME_HEADER) ?? '/account';
}
