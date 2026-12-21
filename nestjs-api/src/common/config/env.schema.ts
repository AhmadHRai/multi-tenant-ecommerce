import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.string().default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
    JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(30),
    PORT: z.coerce.number().int().positive().default(3000),
    NEXTJS_URL: z.string().default('http://localhost:3001'),
    APP_WEB_URL: z.string().optional(),
    CORS_ORIGINS: z.string().optional(),
    INTERNAL_BFF_SECRET: z.string().optional(),
    TRUST_PROXY: z.string().default('0'),
    MOBILE_MIN_VERSION_IOS: z.string().default('1.0.0'),
    MOBILE_LATEST_VERSION_IOS: z.string().default('1.0.0'),
    MOBILE_MIN_VERSION_ANDROID: z.string().default('1.0.0'),
    MOBILE_LATEST_VERSION_ANDROID: z.string().default('1.0.0'),
    MOBILE_MAINTENANCE_MODE: z.string().default('false'),
    MOBILE_MAINTENANCE_MESSAGE: z.string().optional(),
    OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().min(200).default(5000),
    OUTBOX_WORKER_ENABLED: z.string().default('true'),
    OUTBOX_LEASE_SECONDS: z.coerce.number().int().min(15).default(120),
    ALLOW_MOCK_PAYMENTS: z.string().default('false'),
    PAYMENT_INTENT_TTL_MINUTES: z.coerce.number().int().min(5).default(30),
    MAIL_PROVIDER: z.enum(['console', 'resend']).default('console'),
    MAIL_FROM: z.string().default('MTEcom <no-reply@localhost>'),
    RESEND_API_KEY: z.string().optional(),
    PUSH_PROVIDER: z.enum(['noop', 'fcm']).default('noop'),
    FCM_PROJECT_ID: z.string().optional(),
    FCM_CLIENT_EMAIL: z.string().optional(),
    FCM_PRIVATE_KEY: z.string().optional(),
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('./uploads'),
    STORAGE_ORPHAN_GC_ENABLED: z.string().default('false'),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional(),
    S3_FORCE_PATH_STYLE: z.string().default('true'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 32 characters in production',
      });
    }
    if (data.MAIL_PROVIDER === 'resend' && !data.RESEND_API_KEY?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY is required when MAIL_PROVIDER=resend',
      });
    }
    if (
      data.STORAGE_DRIVER === 's3' &&
      (!data.S3_BUCKET?.trim() ||
        !data.S3_ACCESS_KEY?.trim() ||
        !data.S3_SECRET_KEY?.trim())
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['S3_BUCKET'],
        message:
          'S3_BUCKET, S3_ACCESS_KEY, and S3_SECRET_KEY are required when STORAGE_DRIVER=s3',
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

/** Validates required and optional environment variables at application startup. */
export function validateEnv(
  env: Record<string, string | undefined> = process.env,
): EnvConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

/** Reads mobile version requirements and maintenance flags from environment variables. */
export function getMobileConfigEnv(
  env: Record<string, string | undefined> = process.env,
) {
  return {
    iosMin: env.MOBILE_MIN_VERSION_IOS?.trim() || '1.0.0',
    iosLatest: env.MOBILE_LATEST_VERSION_IOS?.trim() || '1.0.0',
    androidMin: env.MOBILE_MIN_VERSION_ANDROID?.trim() || '1.0.0',
    androidLatest: env.MOBILE_LATEST_VERSION_ANDROID?.trim() || '1.0.0',
    maintenanceMode:
      (env.MOBILE_MAINTENANCE_MODE ?? 'false').trim().toLowerCase() === 'true',
    maintenanceMessage: env.MOBILE_MAINTENANCE_MESSAGE?.trim() || null,
  };
}

/** Reads JWT secret and token lifetime configuration from environment variables. */
export function getAuthEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const rawRefreshDays = Number(env.JWT_REFRESH_EXPIRES_DAYS ?? '30');
  const refreshExpiresDays =
    Number.isFinite(rawRefreshDays) && rawRefreshDays > 0
      ? Math.trunc(rawRefreshDays)
      : 30;

  return {
    jwtSecret: env.JWT_SECRET,
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN?.trim() || '15m',
    refreshExpiresDays,
  };
}

/** Reads outbox worker polling configuration from environment variables. */
export function getOutboxEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const workerEnabled =
    (env.OUTBOX_WORKER_ENABLED ?? 'true').trim().toLowerCase() === 'true';
  const rawInterval = Number(env.OUTBOX_POLL_INTERVAL_MS ?? '5000');
  const pollIntervalMs =
    Number.isFinite(rawInterval) && rawInterval >= 200 ? rawInterval : 5000;

  const rawLeaseSeconds = Number(env.OUTBOX_LEASE_SECONDS ?? '120');
  const leaseSeconds =
    Number.isFinite(rawLeaseSeconds) && rawLeaseSeconds >= 15
      ? Math.trunc(rawLeaseSeconds)
      : 120;

  return {
    workerEnabled,
    pollIntervalMs,
    leaseSeconds,
    isTest: env.NODE_ENV === 'test',
  };
}

/** Reads payment intent and strict non-production mock payment flags. */
export function getPaymentEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const isProduction = env.NODE_ENV === 'production';
  const allowMock =
    !isProduction &&
    (env.ALLOW_MOCK_PAYMENTS ?? 'false').trim().toLowerCase() === 'true';
  const rawTtl = Number(env.PAYMENT_INTENT_TTL_MINUTES ?? '30');
  const intentTtlMinutes =
    Number.isFinite(rawTtl) && rawTtl >= 5 ? Math.trunc(rawTtl) : 30;

  return {
    mockPaymentsEnabled: allowMock,
    intentTtlMinutes,
    isProduction,
  };
}

/** Reads transactional email configuration (`resend`, or `console` for local dev). */
export function getMailEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const raw = (env.MAIL_PROVIDER ?? 'console').trim().toLowerCase();
  const provider: 'console' | 'resend' = raw === 'resend' ? raw : 'console';
  return {
    provider,
    from: env.MAIL_FROM?.trim() || 'MTEcom <no-reply@localhost>',
    appWebUrl:
      env.APP_WEB_URL?.trim() ||
      env.NEXTJS_URL?.trim() ||
      'http://localhost:3001',
    resendApiKey: env.RESEND_API_KEY?.trim() || undefined,
  };
}

/** Reads pluggable push notification configuration (noop | fcm). */
export function getPushEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const raw = (env.PUSH_PROVIDER ?? 'noop').trim().toLowerCase();
  const provider: 'noop' | 'fcm' = raw === 'fcm' ? 'fcm' : 'noop';
  return {
    provider,
    fcmProjectId: env.FCM_PROJECT_ID?.trim() || undefined,
    fcmClientEmail: env.FCM_CLIENT_EMAIL?.trim() || undefined,
    fcmPrivateKey:
      env.FCM_PRIVATE_KEY?.replace(/\\n/g, '\n').trim() || undefined,
  };
}

/** Reads self-hosted media storage configuration (local | s3). */
export function getStorageEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const raw = (env.STORAGE_DRIVER ?? 'local').trim().toLowerCase();
  const driver: 'local' | 's3' = raw === 's3' ? 's3' : 'local';
  return {
    driver,
    localDir: env.STORAGE_LOCAL_DIR?.trim() || './uploads',
    orphanGcEnabled:
      (env.STORAGE_ORPHAN_GC_ENABLED ?? 'false').trim().toLowerCase() ===
      'true',
    s3Endpoint: env.S3_ENDPOINT?.trim() || undefined,
    s3Region: env.S3_REGION?.trim() || 'us-east-1',
    s3Bucket: env.S3_BUCKET?.trim() || undefined,
    s3AccessKey: env.S3_ACCESS_KEY?.trim() || undefined,
    s3SecretKey: env.S3_SECRET_KEY?.trim() || undefined,
    s3ForcePathStyle:
      (env.S3_FORCE_PATH_STYLE ?? 'true').trim().toLowerCase() !== 'false',
  };
}

/** Reads the shared internal BFF secret used to verify trusted proxy headers. */
export function getBffSecret(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const secret = env.INTERNAL_BFF_SECRET?.trim();
  return secret || undefined;
}

/** Reads HTTP server CORS and reverse-proxy trust configuration from environment variables. */
export function getServerConfigEnv(
  env: Record<string, string | undefined> = process.env,
) {
  const nextjsUrl = env.NEXTJS_URL?.trim() || 'http://localhost:3001';
  const corsOrigins = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nextjsUrl,
    corsOrigins,
    trustProxy: env.TRUST_PROXY,
  };
}
