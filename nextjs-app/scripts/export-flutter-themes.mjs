// Generates Dart VendorThemePreset definitions with precomputed `Color(0xAARRGGBB)`
// constants from Next.js `src/theme/themes-config.ts` and CSS theme files.
//
// Usage:
//   node scripts/export-flutter-themes.mjs               # print generated Dart to stdout
//   node scripts/export-flutter-themes.mjs --out <path>  # write generated Dart file
//   node scripts/export-flutter-themes.mjs --check <path> # verify target file matches

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const THEMES_CONFIG_PATH = resolve(root, 'src/theme/themes-config.ts');
const GLOBALS_CSS_PATH = resolve(root, 'src/app/globals.css');
const THEMES_CSS_DIR = resolve(root, 'src/theme/styles/themes');

const TOKEN_FIELDS = [
  ['--background', 'background'],
  ['--foreground', 'foreground'],
  ['--card', 'card'],
  ['--primary', 'primary'],
  ['--primary-foreground', 'primaryForeground'],
  ['--secondary', 'secondary'],
  ['--accent', 'accent'],
  ['--muted', 'muted'],
  ['--border', 'border'],
];

function readLf(filePath) {
  return readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
}

function writeLf(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content.replace(/\r\n/g, '\n'), { encoding: 'utf8' });
}

function escapeDartString(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function parseThemesMetadata(configSource) {
  const entryRegex =
    /\{\s*name:\s*"([^"]+)",\s*title:\s*"([^"]+)",\s*group:\s*"([^"]+)",/g;
  const entries = [];
  let match;
  while ((match = entryRegex.exec(configSource)) !== null) {
    entries.push({
      name: match[1],
      title: match[2],
      group: match[3],
    });
  }
  if (entries.length === 0) {
    throw new Error(`No theme entries found in ${THEMES_CONFIG_PATH}`);
  }
  return entries;
}

function extractThemeBlock(cssSource, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const blockRegex = new RegExp(
    `\\[data-theme="${escaped}"\\][^{]*\\{([\\s\\S]*?)\\}`,
    'm'
  );
  const match = cssSource.match(blockRegex);
  if (!match) {
    throw new Error(`Missing CSS block for [data-theme="${selector}"]`);
  }
  return match[1];
}

function parseCssVars(blockBody) {
  const vars = new Map();
  const varRegex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match;
  while ((match = varRegex.exec(blockBody)) !== null) {
    vars.set(match[1], match[2].trim());
  }
  return vars;
}

function parseOklch(cssValue) {
  const match = cssValue.match(
    /^oklch\(\s*([^\s/]+)\s+([^\s/]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\s*\)$/i
  );
  if (!match) {
    throw new Error(`Unsupported color token format: ${cssValue}`);
  }

  const rawL = match[1].trim();
  const l = rawL.endsWith('%') ? parseFloat(rawL) / 100 : parseFloat(rawL);
  const c = parseFloat(match[2].trim());
  const rawH = match[3].trim().replace(/deg$/i, '');
  const hDeg = parseFloat(rawH);

  let alpha = 1;
  if (match[4] !== undefined) {
    const rawA = match[4].trim();
    alpha = rawA.endsWith('%') ? parseFloat(rawA) / 100 : parseFloat(rawA);
  }

  if (
    !Number.isFinite(l) ||
    !Number.isFinite(c) ||
    !Number.isFinite(hDeg) ||
    !Number.isFinite(alpha)
  ) {
    throw new Error(`Invalid numeric values in OKLCH token: ${cssValue}`);
  }

  return { l, c, hDeg, alpha };
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function linearToSrgbByte(linear) {
  const clamped = clamp01(linear);
  const srgb =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(clamp01(srgb) * 255);
}

function oklchToDartColorHex({ l, c, hDeg, alpha }) {
  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const linR = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const linG = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const linB = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

  const aa = Math.round(clamp01(alpha) * 255);
  const rr = linearToSrgbByte(linR);
  const gg = linearToSrgbByte(linG);
  const bb = linearToSrgbByte(linB);

  const hex = [aa, rr, gg, bb]
    .map((byte) => byte.toString(16).toUpperCase().padStart(2, '0'))
    .join('');

  return `Color(0x${hex})`;
}

function extractPalette(cssSource, selector) {
  const block = extractThemeBlock(cssSource, selector);
  const vars = parseCssVars(block);
  const palette = {};

  for (const [cssVar, dartField] of TOKEN_FIELDS) {
    const rawValue = vars.get(cssVar);
    if (!rawValue) {
      throw new Error(`Missing ${cssVar} in [data-theme="${selector}"]`);
    }
    palette[dartField] = oklchToDartColorHex(parseOklch(rawValue));
  }

  return palette;
}

function formatPalette(palette, indent) {
  const lines = TOKEN_FIELDS.map(
    ([, dartField]) => `${indent}  ${dartField}: ${palette[dartField]},`
  );
  return `VendorThemePalette(\n${lines.join('\n')}\n${indent})`;
}

function generateDartSource(themesData) {
  const presetBlocks = themesData
    .map(
      (theme) =>
        `  VendorThemePreset(\n` +
        `    name: '${escapeDartString(theme.name)}',\n` +
        `    title: '${escapeDartString(theme.title)}',\n` +
        `    group: '${escapeDartString(theme.group)}',\n` +
        `    light: ${formatPalette(theme.light, '    ')},\n` +
        `    dark: ${formatPalette(theme.dark, '    ')},\n` +
        `  ),`
    )
    .join('\n');

  return (
    `// GENERATED CODE - DO NOT MODIFY BY HAND.\n` +
    `// Source: nextjs-app/src/theme/themes-config.ts & nextjs-app/src/theme/styles/themes/*.css\n` +
    `// Generator: node nextjs-app/scripts/export-flutter-themes.mjs\n\n` +
    `import 'package:flutter/material.dart';\n\n` +
    `import 'vendor_themes.dart';\n\n` +
    `const List<VendorThemePreset> generatedVendorThemes = <VendorThemePreset>[\n` +
    `${presetBlocks}\n` +
    `];\n`
  );
}

function parseArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return null;
  const val = process.argv[idx + 1];
  if (!val || val.startsWith('--')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return resolve(process.cwd(), val);
}

function resolveThemeCss(name, globalsCss, cssFilesCache) {
  if (name === 'default') return globalsCss;

  const directPath = resolve(THEMES_CSS_DIR, `${name}.css`);
  if (existsSync(directPath)) {
    return readLf(directPath);
  }

  const selectorToken = `[data-theme="${name}-light"]`;
  for (const content of cssFilesCache.values()) {
    if (content.includes(selectorToken)) {
      return content;
    }
  }

  throw new Error(`Missing CSS file for theme "${name}" in ${THEMES_CSS_DIR}`);
}

function main() {
  const configSource = readLf(THEMES_CONFIG_PATH);
  const globalsCss = readLf(GLOBALS_CSS_PATH);
  const themesMeta = parseThemesMetadata(configSource);
  const cssFilesCache = new Map(
    readdirSync(THEMES_CSS_DIR)
      .filter((file) => file.endsWith('.css') && file !== 'index.css')
      .map((file) => [file, readLf(resolve(THEMES_CSS_DIR, file))])
  );

  const themesData = themesMeta.map((meta) => {
    const cssSource = resolveThemeCss(meta.name, globalsCss, cssFilesCache);

    return {
      ...meta,
      light: extractPalette(cssSource, `${meta.name}-light`),
      dark: extractPalette(cssSource, `${meta.name}-dark`),
    };
  });

  const dartSource = generateDartSource(themesData);
  const checkPath = parseArgValue('--check');
  const outPath = parseArgValue('--out');

  if (checkPath) {
    const current = existsSync(checkPath) ? readLf(checkPath) : '';
    if (current !== dartSource) {
      console.error(
        `Theme drift detected at ${checkPath}. Re-run export-flutter-themes.mjs --out ${checkPath}.`
      );
      process.exit(1);
    }
    console.log(`Verified ${themesData.length} vendor themes match ${checkPath}.`);
    return;
  }

  if (outPath) {
    writeLf(outPath, dartSource);
    console.log(`Generated ${themesData.length} vendor themes -> ${outPath}`);
    return;
  }

  process.stdout.write(dartSource);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
