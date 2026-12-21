import 'server-only';

import { createHash } from 'node:crypto';
import { z } from 'zod';

import { resolveBffForwardHeaders } from '@/shared/api/bff-headers';
import { coalesceRefresh } from '@/shared/auth/proxy-logic';
import { env } from '@/shared/env';

const refreshResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().int().positive().optional(),
});

const RECENT_ROTATION_TTL_MS = 5_000;
const MAX_RECENT_ROTATION_ENTRIES = 500;
const CONFLICT_RETRY_DELAY_MS = 75;
const MAX_CONFLICT_ATTEMPTS = 2;

export type SilentRefreshResult =
  | {
      readonly status: 'ok';
      readonly accessToken: string;
      readonly refreshToken: string;
      readonly expiresIn: number;
    }
  | { readonly status: 'invalid' }
  | { readonly status: 'conflict' }
  | { readonly status: 'error' };

interface CachedRotation {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresIn: number;
  readonly cachedUntilMs: number;
}

const recentRotations = new Map<string, CachedRotation>();

function hashTokenKey(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getRecentRotation(tokenKey: string): SilentRefreshResult | null {
  const entry = recentRotations.get(tokenKey);
  if (!entry) return null;
  if (Date.now() >= entry.cachedUntilMs) {
    recentRotations.delete(tokenKey);
    return null;
  }
  return {
    status: 'ok',
    accessToken: entry.accessToken,
    refreshToken: entry.refreshToken,
    expiresIn: entry.expiresIn,
  };
}

function setRecentRotation(
  tokenKey: string,
  value: {
    readonly accessToken: string;
    readonly refreshToken: string;
    readonly expiresIn: number;
  }
): void {
  if (recentRotations.size >= MAX_RECENT_ROTATION_ENTRIES) {
    const oldestKey = recentRotations.keys().next().value;
    if (oldestKey !== undefined) {
      recentRotations.delete(oldestKey);
    }
  }
  recentRotations.set(tokenKey, {
    ...value,
    cachedUntilMs: Date.now() + RECENT_ROTATION_TTL_MS,
  });
}

export function clearRecentRefreshCacheForTests(): void {
  recentRotations.clear();
}

/**
 * Silently rotates an expired or missing access token via NestJS `/v1/auth/refresh`,
 * coalescing concurrent requests and retrying once on `409` grace-window conflicts.
 */
export function performSilentRefresh(
  refreshToken: string,
  incomingHeaders?: Headers
): Promise<SilentRefreshResult> {
  const tokenKey = hashTokenKey(refreshToken);
  const cached = getRecentRotation(tokenKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  return coalesceRefresh(tokenKey, async () => {
    const cachedAfterQueue = getRecentRotation(tokenKey);
    if (cachedAfterQueue) {
      return cachedAfterQueue;
    }

    try {
      const bffHeaders = await resolveBffForwardHeaders(incomingHeaders);

      for (let attempt = 0; attempt < MAX_CONFLICT_ATTEMPTS; attempt += 1) {
        if (attempt > 0) {
          await new Promise((resolve) =>
            setTimeout(resolve, CONFLICT_RETRY_DELAY_MS)
          );
          const cachedOnRetry = getRecentRotation(tokenKey);
          if (cachedOnRetry) {
            return cachedOnRetry;
          }
        }

        const response = await fetch(`${env.nestjsApiUrl}/v1/auth/refresh`, {
          method: 'POST',
          headers: {
            ...bffHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh_token: refreshToken }),
          cache: 'no-store',
          signal: AbortSignal.timeout(8_000),
        });

        if (response.status === 401 || response.status === 403) {
          return { status: 'invalid' };
        }

        if (response.status === 409) {
          if (attempt + 1 < MAX_CONFLICT_ATTEMPTS) {
            continue;
          }
          return { status: 'conflict' };
        }

        if (!response.ok) {
          return { status: 'error' };
        }

        const raw = (await response.json()) as unknown;
        const parsed = refreshResponseSchema.safeParse(raw);
        if (!parsed.success) {
          return { status: 'error' };
        }

        const okResult = {
          accessToken: parsed.data.access_token,
          refreshToken: parsed.data.refresh_token,
          expiresIn: parsed.data.expires_in ?? 900,
        };
        setRecentRotation(tokenKey, okResult);

        return {
          status: 'ok',
          ...okResult,
        };
      }

      return { status: 'conflict' };
    } catch {
      return { status: 'error' };
    }
  });
}
