import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { DocumentBuilder } from '@nestjs/swagger';
import * as express from 'express';
import helmet from 'helmet';
import { getServerConfigEnv, validateEnv } from './common/config/env.schema';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';

export interface ConfigureAppOptions {
  skipEnvValidation?: boolean;
}

interface ExpressLikeApp {
  set?: (setting: string, val: unknown) => void;
}

function parseTrustProxy(raw: string | undefined): boolean | number | string {
  const trimmed = (raw ?? '0').trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  const numeric = Number(trimmed);
  if (!Number.isNaN(numeric) && trimmed.length > 0) {
    return numeric;
  }
  return trimmed;
}

export function buildAllowedCorsOrigins(): Set<string> {
  const { nextjsUrl, corsOrigins } = getServerConfigEnv();
  return new Set([nextjsUrl, ...corsOrigins]);
}

/** Configures global middleware, versioning, CORS, validation pipes, and exception filters on the NestJS app. */
export function configureApp(
  app: INestApplication,
  options?: ConfigureAppOptions,
): void {
  if (!options?.skipEnvValidation) {
    validateEnv();
  }

  const expressInstance = app.getHttpAdapter().getInstance() as
    ExpressLikeApp | undefined;
  if (typeof expressInstance?.set === 'function') {
    expressInstance.set(
      'trust proxy',
      parseTrustProxy(getServerConfigEnv().trustProxy),
    );
  }

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  const allowedOrigins = buildAllowedCorsOrigins();
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());
  app.enableShutdownHooks();
}

/** Builds the OpenAPI/Swagger document configuration for MTEcom v2. */
export function buildSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('MTEcom v2 ERP & Marketplace API')
    .setDescription(
      'Multi-vendor e-commerce marketplace and merchant ERP backend API.',
    )
    .setVersion('2.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT access token',
      },
      'bearer',
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'x-guest-id',
        in: 'header',
        description: 'Guest cart session identifier',
      },
      'x-guest-id',
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'Idempotency-Key',
        in: 'header',
        description: 'Idempotency key for safe mutation retries',
      },
      'Idempotency-Key',
    )
    .build();
}
