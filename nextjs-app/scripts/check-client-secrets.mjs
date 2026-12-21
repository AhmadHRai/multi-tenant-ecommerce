// Ensures server-only secret identifiers (NESTJS_API_URL, JWT_SECRET, INTERNAL_BFF_SECRET) never appear in
// 'use client' files, in non-`server-only` source modules, or in built client bundles (.next/static).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = resolve(root, 'src');
const STATIC_DIR = resolve(root, '.next/static');

const FORBIDDEN_CLIENT_IDENTIFIERS = [
  'NESTJS_API_URL',
  'JWT_SECRET',
  'INTERNAL_BFF_SECRET',
];
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);

function collectFiles(dir, filterExt) {
  if (!existsSync(dir)) return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, filterExt));
    } else if (entry.isFile()) {
      if (!filterExt || filterExt.has(extname(entry.name))) {
        results.push(full);
      }
    }
  }
  return results;
}

function isUseClientFile(content) {
  const trimmed = content.trimStart();
  return (
    trimmed.startsWith("'use client'") ||
    trimmed.startsWith('"use client"') ||
    /^(\/\*[\s\S]*?\*\/\s*|\/\/.*\r?\n\s*)*['"]use client['"]/.test(trimmed)
  );
}

function hasServerOnlyImport(content) {
  return /import\s+['"]server-only['"]/.test(content);
}

function loadEnvValues() {
  const values = new Map();
  for (const key of FORBIDDEN_CLIENT_IDENTIFIERS) {
    const fromProc = process.env[key]?.trim();
    if (fromProc && fromProc.length >= 8) {
      values.set(key, fromProc);
    }
  }

  for (const envFile of ['.env', '.env.local']) {
    const fullPath = resolve(root, envFile);
    if (!existsSync(fullPath)) continue;
    const lines = readFileSync(fullPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/.exec(line);
      if (!match) continue;
      const [, key, rawVal] = match;
      if (!FORBIDDEN_CLIENT_IDENTIFIERS.includes(key)) continue;
      const cleaned = rawVal.replace(/^['"]|['"]$/g, '').trim();
      if (cleaned.length >= 8) {
        values.set(key, cleaned);
      }
    }
  }

  return [...values.entries()].map(([key, value]) => ({ key, value }));
}

const violations = [];

for (const file of collectFiles(SRC_DIR, SOURCE_EXTENSIONS)) {
  if (file.endsWith('.test.ts') || file.endsWith('.test.tsx')) continue;
  const content = readFileSync(file, 'utf8');
  const isClient = isUseClientFile(content);
  const isServerOnly = hasServerOnlyImport(content);

  for (const key of FORBIDDEN_CLIENT_IDENTIFIERS) {
    if (!content.includes(key)) continue;
    if (isClient) {
      violations.push({
        kind: 'use-client',
        key,
        file: relative(root, file),
      });
    } else if (!isServerOnly) {
      violations.push({
        kind: 'missing-server-only',
        key,
        file: relative(root, file),
      });
    }
  }
}

if (existsSync(STATIC_DIR)) {
  const secretValues = loadEnvValues();
  for (const file of collectFiles(STATIC_DIR, null)) {
    const content = readFileSync(file, 'utf8');
    for (const key of FORBIDDEN_CLIENT_IDENTIFIERS) {
      if (content.includes(key)) {
        violations.push({
          kind: 'bundle-identifier',
          key,
          file: relative(root, file),
        });
      }
    }
    for (const { key, value } of secretValues) {
      if (content.includes(value)) {
        violations.push({
          kind: 'bundle-value',
          key,
          file: relative(root, file),
        });
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Client secret leak check FAILED:');
  for (const v of violations) {
    console.error(`  - [${v.kind}] ${v.key} found in ${v.file}`);
  }
  process.exit(1);
}

console.log(
  `Client secret check passed: ${FORBIDDEN_CLIENT_IDENTIFIERS.join(', ')} confined to server-only modules and absent from client bundles.`
);
