import 'server-only';

import { z } from 'zod';

const serverEnvSchema = z.object({
  NESTJS_API_URL: z
    .string()
    .url('NESTJS_API_URL must be a valid URL')
    .transform((val) => val.replace(/\/+$/, '')),
  JWT_SECRET: z
    .string()
    .min(8, 'JWT_SECRET must be at least 8 characters'),
  NEXT_PUBLIC_ROOT_DOMAIN: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  INTERNAL_BFF_SECRET: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  TRUSTED_PROXY_HOPS: z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (!val) return 0;
      const parsed = Number.parseInt(val, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

export interface ServerEnv {
  readonly nestjsApiUrl: string;
  readonly jwtSecret: string;
  readonly jwtSecretBytes: Uint8Array;
  readonly rootDomain: string | undefined;
  readonly internalBffSecret: string | undefined;
  readonly trustedProxyHops: number;
  readonly nodeEnv: 'development' | 'production' | 'test';
  readonly isProduction: boolean;
}

export function parseServerEnv(
  source: Readonly<Record<string, string | undefined>>
): ServerEnv {
  const result = serverEnvSchema.safeParse({
    NESTJS_API_URL: source.NESTJS_API_URL,
    JWT_SECRET: source.JWT_SECRET,
    NEXT_PUBLIC_ROOT_DOMAIN: source.NEXT_PUBLIC_ROOT_DOMAIN,
    INTERNAL_BFF_SECRET: source.INTERNAL_BFF_SECRET,
    TRUSTED_PROXY_HOPS: source.TRUSTED_PROXY_HOPS,
    NODE_ENV: source.NODE_ENV || undefined,
  });

  if (!result.success) {
    const details = result.error.issues.map((issue) => {
      const key = String(issue.path[0] ?? 'env');
      const missing = !source[key];
      return `  - ${key}: ${missing ? 'is required' : issue.message}`;
    });
    throw new Error(
      `Invalid server environment variables (see .env.example):\n${details.join('\n')}`
    );
  }

  const data = result.data;
  return Object.freeze({
    nestjsApiUrl: data.NESTJS_API_URL,
    jwtSecret: data.JWT_SECRET,
    jwtSecretBytes: new TextEncoder().encode(data.JWT_SECRET),
    rootDomain: data.NEXT_PUBLIC_ROOT_DOMAIN,
    internalBffSecret: data.INTERNAL_BFF_SECRET,
    trustedProxyHops: data.TRUSTED_PROXY_HOPS,
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === 'production',
  });
}

let cachedEnv: ServerEnv | undefined;

function loadEnv(): ServerEnv {
  cachedEnv ??= parseServerEnv(process.env);
  return cachedEnv;
}

/**
 * Lazily validated server environment so importing this module during `next build`
 * does not throw when runtime secrets are not yet injected.
 */
export const env: ServerEnv = Object.freeze(
  Object.defineProperties({} as ServerEnv, {
    nestjsApiUrl: { enumerable: true, get: () => loadEnv().nestjsApiUrl },
    jwtSecret: { enumerable: true, get: () => loadEnv().jwtSecret },
    jwtSecretBytes: { enumerable: true, get: () => loadEnv().jwtSecretBytes },
    rootDomain: { enumerable: true, get: () => loadEnv().rootDomain },
    internalBffSecret: {
      enumerable: true,
      get: () => loadEnv().internalBffSecret,
    },
    trustedProxyHops: {
      enumerable: true,
      get: () => loadEnv().trustedProxyHops,
    },
    nodeEnv: { enumerable: true, get: () => loadEnv().nodeEnv },
    isProduction: { enumerable: true, get: () => loadEnv().isProduction },
  })
);
