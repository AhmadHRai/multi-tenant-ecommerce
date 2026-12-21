import 'dotenv/config';
import 'reflect-metadata';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import type { Type } from '@nestjs/common';
import { buildSwaggerConfig, configureApp } from '../src/app.setup';

interface LoadedAppModule {
  AppModule: Type<unknown>;
}

function loadCompiledAppModule(): Type<unknown> {
  const candidates = [
    join(process.cwd(), 'dist', 'src', 'app.module.js'),
    join(process.cwd(), 'dist', 'app.module.js'),
  ];

  for (const distPath of candidates) {
    if (existsSync(distPath)) {
      // Use compiled output so @nestjs/swagger CLI plugin metadata is included
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require(distPath) as LoadedAppModule;
      return mod.AppModule;
    }
  }

  throw new Error(
    `Compiled AppModule not found at ${candidates.join(' or ')}. Run "pnpm run build" before exporting OpenAPI.`,
  );
}

async function exportOpenApi(): Promise<void> {
  const AppModuleClass = loadCompiledAppModule();
  const app = await NestFactory.create<NestExpressApplication>(AppModuleClass, {
    logger: ['error', 'warn'],
  });

  configureApp(app);

  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());

  const outputPath = join(process.cwd(), 'contracts', 'openapi.json');
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

  const pathCount = Object.keys(document.paths).length;
  const schemaCount = Object.keys(document.components?.schemas ?? {}).length;
  console.log(
    `Exported OpenAPI contract to ${outputPath} (${pathCount} paths, ${schemaCount} schemas)`,
  );

  await app.close();
}

exportOpenApi()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error('Failed to export OpenAPI schema:', err);
    process.exit(1);
  });
