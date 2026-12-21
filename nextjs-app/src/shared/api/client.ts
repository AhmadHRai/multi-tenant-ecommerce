import 'server-only';

import { cookies } from 'next/headers';
import createClient, { type Client, type Middleware } from 'openapi-fetch';

import { resolveBffForwardHeaders } from '@/shared/api/bff-headers';
import { env } from '@/shared/env';
import type { paths } from '@/shared/api/openapi';
import {
  ACCESS_TOKEN_COOKIE,
  ACTIVE_VENDOR_COOKIE,
  GUEST_ID_COOKIE,
} from '@/shared/auth/cookie-names';

export interface ServerApiClientOptions {
  /** Override the `access_token` cookie (pass `null` to omit Authorization header). */
  accessToken?: string | null;
  /** Override the `guest_id` cookie (pass `null` to omit x-guest-id header). */
  guestId?: string | null;
  /** Override the `active_vendor_id` cookie (pass `null` to omit x-vendor-id header). */
  vendorId?: string | null;
  /** Optional Idempotency-Key header for critical mutations. */
  idempotencyKey?: string;
  /** Skip reading Next.js request cookies entirely (useful for public or custom calls). */
  skipCookies?: boolean;
  /** Request timeout in milliseconds (default 15_000). */
  timeoutMs?: number;
}

export type ServerApiClient = Client<paths>;

const DEFAULT_TIMEOUT_MS = 15_000;

async function resolveHeaders(
  options: ServerApiClientOptions
): Promise<Record<string, string>> {
  const headers: Record<string, string> = await resolveBffForwardHeaders();

  let cookieStore: Awaited<ReturnType<typeof cookies>> | null = null;
  if (!options.skipCookies) {
    try {
      cookieStore = await cookies();
    } catch {
      cookieStore = null;
    }
  }

  const accessToken =
    options.accessToken !== undefined
      ? options.accessToken
      : (cookieStore?.get(ACCESS_TOKEN_COOKIE)?.value ?? null);

  const guestId =
    options.guestId !== undefined
      ? options.guestId
      : (cookieStore?.get(GUEST_ID_COOKIE)?.value ?? null);

  const vendorId =
    options.vendorId !== undefined
      ? options.vendorId
      : (cookieStore?.get(ACTIVE_VENDOR_COOKIE)?.value ?? null);

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }
  if (guestId) {
    headers['x-guest-id'] = guestId;
  }
  if (vendorId) {
    headers['x-vendor-id'] = vendorId;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  return headers;
}

/**
 * Creates a server-only typed `openapi-fetch` client pointing at `NESTJS_API_URL`.
 * Automatically injects `Authorization: Bearer`, `x-guest-id`, `x-vendor-id`, and
 * `Idempotency-Key` headers.
 */
export async function createServerApiClient(
  options: ServerApiClientOptions = {}
): Promise<ServerApiClient> {
  const defaultHeaders = await resolveHeaders(options);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const client = createClient<paths>({
    baseUrl: env.nestjsApiUrl,
    headers: defaultHeaders,
    fetch: (request: Request): Promise<Response> => {
      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      const signal = request.signal
        ? AbortSignal.any([request.signal, timeoutSignal])
        : timeoutSignal;

      return fetch(request, {
        cache: 'no-store',
        signal,
      });
    },
  });

  const correlationMiddleware: Middleware = {
    onRequest({ request }) {
      if (!request.headers.has('x-correlation-id')) {
        request.headers.set('x-correlation-id', crypto.randomUUID());
      }
      return request;
    },
  };

  client.use(correlationMiddleware);
  return client;
}
