import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export interface RequestWithId extends Request {
  requestId?: string;
}

const SENSITIVE_KEY_PATTERN =
  /^(authorization|cookie|set-cookie|password|currentpassword|newpassword|refresh_token|refreshtoken|access_token|accesstoken|token|secret)$/i;

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitive(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function normalizeRequestId(raw: string | string[] | undefined): string {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (
    typeof candidate === 'string' &&
    candidate.trim().length > 0 &&
    candidate.trim().length <= 128 &&
    /^[a-zA-Z0-9._-]+$/.test(candidate.trim())
  ) {
    return candidate.trim();
  }
  return randomUUID();
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: RequestWithId, res: Response, next: NextFunction): void {
    const requestId = normalizeRequestId(
      req.headers['x-request-id'] ?? req.headers['x-correlation-id'],
    );
    req.requestId = requestId;
    req.headers['x-request-id'] = requestId;
    res.setHeader('x-request-id', requestId);

    const startedAt = Date.now();
    res.on('finish', () => {
      if (process.env.NODE_ENV === 'test') {
        return;
      }
      const durationMs = Date.now() - startedAt;
      const logEntry = redactSensitive({
        timestamp: new Date().toISOString(),
        requestId,
        method: req.method,
        path: req.originalUrl || req.url,
        statusCode: res.statusCode,
        durationMs,
        ip: req.ip,
      });
      this.logger.log(JSON.stringify(logEntry));
    });

    next();
  }
}
