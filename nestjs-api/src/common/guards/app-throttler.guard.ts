import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'crypto';
import { getBffSecret } from '../config/env.schema';

function safeSecretEquals(expected: string, provided: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, providedBuf);
}

function getHeaderString(
  headers: Record<string, unknown>,
  name: string,
): string | undefined {
  const val = headers[name];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return undefined;
}

/** Rate-limit guard that verifies trusted BFF forwarding headers and keys auth endpoints by IP and email. */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const headers =
      typeof req.headers === 'object' && req.headers !== null
        ? (req.headers as Record<string, unknown>)
        : {};

    let clientIp =
      typeof req.ip === 'string' && req.ip.length > 0 ? req.ip : 'unknown';

    const bffSecret = getBffSecret();
    const providedSecret = getHeaderString(headers, 'x-bff-secret')?.trim();
    if (
      bffSecret &&
      providedSecret &&
      safeSecretEquals(bffSecret, providedSecret)
    ) {
      const forwardedFor = getHeaderString(headers, 'x-forwarded-for');
      const realIp = getHeaderString(headers, 'x-real-ip');
      const firstForwarded = forwardedFor?.split(',')[0]?.trim();
      if (firstForwarded) {
        clientIp = firstForwarded;
      } else if (realIp?.trim()) {
        clientIp = realIp.trim();
      }
    }

    const rawUrl =
      typeof req.originalUrl === 'string'
        ? req.originalUrl
        : typeof req.url === 'string'
          ? req.url
          : typeof req.path === 'string'
            ? req.path
            : '';
    const pathname = rawUrl.split('?')[0] ?? '';

    if (/\/auth\/(login|forgot-password)$/.test(pathname)) {
      const body =
        typeof req.body === 'object' && req.body !== null
          ? (req.body as Record<string, unknown>)
          : undefined;
      const email =
        body && typeof body.email === 'string'
          ? body.email.trim().toLowerCase()
          : '';
      if (email) {
        return Promise.resolve(`${clientIp}:${email}`);
      }
    }

    return Promise.resolve(clientIp);
  }
}
