import {
  VALID_THEME_NAMES,
  type AnnouncementBarConfig,
  type ThemeMode,
  type ThemeName,
  type VendorSocialLinks,
} from '@/features/storefront/vendor/types';
import { extractSubdomain } from '@/shared/auth/proxy-logic';

const VALID_THEME_SET = new Set<string>(VALID_THEME_NAMES);
const SAFE_HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates that a color string is a strict hex color (`#rgb`, `#rrggbb`, `#rrggbbaa`)
 * to prevent CSS injection into inline styles or `linear-gradient(...)`.
 */
export function sanitizeCssColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return SAFE_HEX_COLOR_RE.test(trimmed) ? trimmed : undefined;
}

/**
 * Resolves the server-side `data-theme` attribute from `vendor.theme`.
 * Always falls back to `'default-light'` if missing, legacy, or invalid.
 */
export function resolveVendorDataTheme(theme: unknown): string {
  if (!isRecord(theme)) {
    return 'default-light';
  }

  const rawName = theme.themeName;
  const rawMode = theme.mode;

  const themeName: ThemeName =
    typeof rawName === 'string' && VALID_THEME_SET.has(rawName)
      ? (rawName as ThemeName)
      : 'default';

  const mode: ThemeMode = rawMode === 'dark' ? 'dark' : 'light';

  return `${themeName}-${mode}`;
}

/**
 * Extracts a validated announcement bar config if enabled and text is non-empty.
 */
export function resolveAnnouncementBar(
  theme: unknown
): AnnouncementBarConfig | null {
  if (!isRecord(theme) || !isRecord(theme.announcementBar)) {
    return null;
  }

  const bar = theme.announcementBar;
  const enabled = bar.enabled === true;
  const text = typeof bar.text === 'string' ? bar.text.trim() : '';

  if (!enabled || text.length === 0) {
    return null;
  }

  return {
    enabled: true,
    text: text.slice(0, 120),
    backgroundColor: sanitizeCssColor(bar.backgroundColor) ?? '',
    textColor: sanitizeCssColor(bar.textColor) ?? '',
  };
}

const SOCIAL_HOSTS: Readonly<
  Record<keyof VendorSocialLinks, readonly string[]>
> = {
  instagram: ['instagram.com', 'www.instagram.com'],
  twitter: ['twitter.com', 'www.twitter.com', 'x.com', 'www.x.com'],
  facebook: ['facebook.com', 'www.facebook.com'],
  tiktok: ['tiktok.com', 'www.tiktok.com'],
  youtube: ['youtube.com', 'www.youtube.com'],
};

/**
 * Validates social links using `URL` parsing against each platform's allowed
 * HTTPS hostnames and requires a non-empty profile path.
 */
export function validateSocialLinks(raw: unknown): VendorSocialLinks {
  if (!isRecord(raw)) {
    return {};
  }

  const result: {
    instagram?: string;
    twitter?: string;
    facebook?: string;
    tiktok?: string;
    youtube?: string;
  } = {};

  (Object.keys(SOCIAL_HOSTS) as Array<keyof VendorSocialLinks>).forEach(
    (key) => {
      const value = raw[key];
      if (typeof value !== 'string') return;
      const trimmed = value.trim();
      if (trimmed.length === 0 || /[\r\n\t\s]/.test(trimmed)) return;

      let parsed: URL;
      try {
        parsed = new URL(trimmed);
      } catch {
        return;
      }

      if (parsed.protocol !== 'https:') return;
      const host = parsed.hostname.toLowerCase();
      if (!SOCIAL_HOSTS[key].includes(host)) return;
      if (parsed.pathname.length <= 1) return;
      if (key === 'tiktok' && !parsed.pathname.startsWith('/@')) return;

      result[key] = parsed.toString();
    }
  );

  return result;
}

/**
 * Ensures section CTA/banner links are safe relative paths (no external URLs,
 * protocol-relative URLs, backslash-prefixed URLs, or control characters).
 */
export function sanitizeRelativeHref(
  href: string | undefined | null,
  fallback = '/products'
): string {
  if (!href) return fallback;
  const trimmed = href.trim();
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Returns the clean root marketplace URL for "Main Marketplace" navigation.
 */
export function getMainMarketplaceUrl(): string {
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  if (rootDomain && rootDomain.length > 0 && rootDomain !== 'localhost') {
    return `https://${rootDomain}`;
  }
  return 'http://localhost:3001';
}

export function getVendorMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  }
  return (name.trim().slice(0, 2) || 'ST').toUpperCase();
}

/**
 * Resolves the storefront URL prefix for a vendor request.
 * Returns `''` on subdomain host rewrites (`{vendorSlug}.localhost` or
 * `{vendorSlug}.{rootDomain}`) and `/${vendorSlug}` on path-based routes
 * (e.g., `localhost:3001/{vendorSlug}` or ERP Live Storefront Preview iframe).
 */
export function resolveVendorBasePath(
  vendorSlug: string,
  hostHeader: string | null | undefined,
  rootDomain?: string
): string {
  const subdomain = extractSubdomain(hostHeader ?? '', rootDomain);
  if (subdomain && subdomain === vendorSlug.toLowerCase()) {
    return '';
  }
  return `/${vendorSlug}`;
}

/**
 * Joins a vendor `basePath` (`''` or `'/{vendorSlug}'`) with an internal
 * storefront relative path without double-prefixing.
 */
export function buildVendorHref(basePath: string, path: string): string {
  const normalizedBase = basePath.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (normalizedBase.length === 0) {
    return normalizedPath;
  }

  if (normalizedPath === '/') {
    return normalizedBase;
  }

  if (
    normalizedPath === normalizedBase ||
    normalizedPath.startsWith(`${normalizedBase}/`) ||
    normalizedPath.startsWith(`${normalizedBase}?`) ||
    normalizedPath.startsWith(`${normalizedBase}#`)
  ) {
    return normalizedPath;
  }

  return `${normalizedBase}${normalizedPath}`;
}
