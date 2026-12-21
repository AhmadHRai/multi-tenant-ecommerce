import 'server-only';

import { headers } from 'next/headers';

import { env } from '@/shared/env';

function resolveTrustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Resolves internal BFF trust and client IP forwarding headers for requests
 * dispatched from the Next.js server layer to `nestjs-api`.
 *
 * Client IP headers are only forwarded when `TRUSTED_PROXY_HOPS > 0`, selecting
 * the hop-stripped IP from the right side of `x-forwarded-for` so untrusted
 * client-spoofed headers are never blindly trusted.
 */
export async function resolveBffForwardHeaders(
  incomingHeaders?: Headers
): Promise<Record<string, string>> {
  const forwarded: Record<string, string> = {};
  const trustedHops = resolveTrustedProxyHops();

  if (trustedHops > 0) {
    let sourceHeaders: Headers | null = incomingHeaders ?? null;
    if (!sourceHeaders) {
      try {
        sourceHeaders = await headers();
      } catch {
        sourceHeaders = null;
      }
    }

    if (sourceHeaders) {
      const xff = sourceHeaders.get('x-forwarded-for')?.trim();
      const realIp = sourceHeaders.get('x-real-ip')?.trim();

      if (xff) {
        const hops = xff
          .split(',')
          .map((part) => part.trim())
          .filter((part) => part.length > 0);
        if (hops.length > 0) {
          const clientIndex = Math.max(0, hops.length - trustedHops);
          const clientIp = hops[clientIndex];
          if (clientIp) {
            forwarded['x-forwarded-for'] = clientIp;
            forwarded['x-real-ip'] = clientIp;
          }
        }
      } else if (realIp) {
        forwarded['x-forwarded-for'] = realIp;
        forwarded['x-real-ip'] = realIp;
      }
    }
  }

  const secret = env.internalBffSecret;
  if (secret) {
    forwarded['x-bff-secret'] = secret;
  }

  return forwarded;
}
