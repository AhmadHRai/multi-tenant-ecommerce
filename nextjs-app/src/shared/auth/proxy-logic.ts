export const PROTECTED_PATH_PREFIXES = [
  '/account',
  '/checkout',
  '/dashboard',
  '/admin',
] as const;

export const PLATFORM_EXCLUDED_PATH_PREFIXES = [
  '/dashboard',
  '/admin',
  '/account',
  '/cart',
  '/checkout',
  '/order-completed',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/api',
] as const;

const RESERVED_SUBDOMAINS = new Set<string>([
  'www',
  'api',
  'auth',
  'static',
  'dashboard',
  'admin',
  'account',
  'cart',
  'checkout',
  'order-completed',
  'login',
  'register',
  '_next',
]);

const VALID_SUBDOMAIN_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export interface ProxyInput {
  readonly hostHeader: string;
  readonly pathname: string;
  readonly search: string;
  readonly hasAccessToken: boolean;
  readonly hasGuestId: boolean;
  readonly rootDomain?: string;
}

export type ProxyDecision =
  | {
      readonly action: 'redirect';
      readonly pathname: string;
      readonly searchParams?: Record<string, string>;
      readonly setGuestCookie: boolean;
      readonly cookieDomain: string | undefined;
    }
  | {
      readonly action: 'rewrite';
      readonly pathname: string;
      readonly subdomain: string;
      readonly setGuestCookie: boolean;
      readonly cookieDomain: string | undefined;
    }
  | {
      readonly action: 'next';
      readonly setGuestCookie: boolean;
      readonly cookieDomain: string | undefined;
    };

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(padded, 'base64').toString('utf8');
    }
    if (typeof atob === 'function') {
      return atob(padded);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Checks whether a JWT token is malformed or within `skewSeconds` of its `exp` claim.
 * Signature verification is still performed by `jose` in `getSession()`.
 */
export function isJwtExpiredOrNearExpiry(
  token: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  skewSeconds = 15
): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return true;
  }
  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return true;
  }
  try {
    const parsed = JSON.parse(decoded) as { exp?: unknown };
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) {
      return true;
    }
    return parsed.exp <= nowSeconds + skewSeconds;
  } catch {
    return true;
  }
}

/** Returns `true` when an access token is structurally valid and has not yet reached `exp`. */
export function isAccessTokenUsable(
  accessToken: string | null | undefined,
  nowSeconds = Math.floor(Date.now() / 1000)
): boolean {
  if (!accessToken) {
    return false;
  }
  return !isJwtExpiredOrNearExpiry(accessToken, nowSeconds, 0);
}

/** Determines whether proxy middleware should silently rotate tokens before rendering the request. */
export function shouldAttemptSilentRefresh(input: {
  readonly accessToken: string | null | undefined;
  readonly hasRefreshToken: boolean;
  readonly nowSeconds?: number;
}): boolean {
  if (!input.hasRefreshToken) {
    return false;
  }
  if (!input.accessToken) {
    return true;
  }
  return isJwtExpiredOrNearExpiry(input.accessToken, input.nowSeconds);
}

/**
 * Updates or deletes cookie pairs inside a raw `Cookie` request header
 * so downstream Server Components immediately observe freshly rotated tokens.
 */
export function upsertCookieHeader(
  cookieHeader: string | null,
  updates: Readonly<Record<string, string | null>>
): string {
  const pairs = new Map<string, string>();
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const name = part.slice(0, idx).trim();
      const value = part.slice(idx + 1).trim();
      if (name) {
        pairs.set(name, value);
      }
    }
  }

  for (const [name, value] of Object.entries(updates)) {
    if (value === null) {
      pairs.delete(name);
    } else {
      pairs.set(name, value);
    }
  }

  return Array.from(pairs.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
}

const inFlightRefreshRequests = new Map<string, Promise<unknown>>();

export function coalesceRefresh<T>(
  key: string,
  task: () => Promise<T>
): Promise<T> {
  const existing = inFlightRefreshRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }
  const promise = task().finally(() => {
    inFlightRefreshRequests.delete(key);
  });
  inFlightRefreshRequests.set(key, promise);
  return promise;
}

/**
 * Extracts a validated tenant subdomain slug from the `Host` header.
 * Supports `{slug}.localhost[:port]` in dev and `{slug}.{rootDomain}[:port]` in prod.
 * Rejects reserved platform slugs and invalid DNS labels.
 */
export function extractSubdomain(
  hostHeader: string,
  rootDomain?: string
): string | null {
  const host = (hostHeader.split(':')[0] ?? '').trim().toLowerCase();
  if (!host) return null;

  let candidate: string | null = null;

  if (host.endsWith('.localhost')) {
    candidate = host.slice(0, -'.localhost'.length);
  } else if (rootDomain) {
    const normalizedRoot = rootDomain.trim().toLowerCase().replace(/^\./, '');
    if (normalizedRoot && host.endsWith(`.${normalizedRoot}`)) {
      candidate = host.slice(0, -(normalizedRoot.length + 1));
    }
  }

  if (
    !candidate ||
    RESERVED_SUBDOMAINS.has(candidate) ||
    !VALID_SUBDOMAIN_SLUG.test(candidate)
  ) {
    return null;
  }

  return candidate;
}

/**
 * Resolves the cross-subdomain cookie domain (`localhost` in dev or `rootDomain` in prod).
 */
export function resolveCookieDomain(
  hostHeader: string,
  rootDomain?: string
): string | undefined {
  const host = (hostHeader.split(':')[0] ?? '').trim().toLowerCase();
  if (!host) return undefined;

  if (host === 'localhost' || host.endsWith('.localhost')) {
    return 'localhost';
  }

  if (rootDomain) {
    const normalizedRoot = rootDomain.trim().toLowerCase().replace(/^\./, '');
    if (
      normalizedRoot &&
      (host === normalizedRoot || host.endsWith(`.${normalizedRoot}`))
    ) {
      return normalizedRoot;
    }
  }

  return undefined;
}

/**
 * Pure decision function for Next.js `src/proxy.ts` so every routing/auth/cookie
 * branch is deterministically unit-testable.
 */
export function evaluateProxyRequest(input: ProxyInput): ProxyDecision {
  const cookieDomain = resolveCookieDomain(input.hostHeader, input.rootDomain);
  const setGuestCookie = !input.hasGuestId;

  if (
    matchesPrefix(input.pathname, PROTECTED_PATH_PREFIXES) &&
    !input.hasAccessToken
  ) {
    const redirectTarget = `${input.pathname}${input.search}`;
    return {
      action: 'redirect',
      pathname: '/login',
      searchParams: { redirect: redirectTarget },
      setGuestCookie,
      cookieDomain,
    };
  }

  const subdomain = extractSubdomain(input.hostHeader, input.rootDomain);
  const isPlatformPath = matchesPrefix(
    input.pathname,
    PLATFORM_EXCLUDED_PATH_PREFIXES
  );

  if (subdomain && !isPlatformPath) {
    const rewrittenPath =
      input.pathname === '/' ? `/${subdomain}` : `/${subdomain}${input.pathname}`;
    return {
      action: 'rewrite',
      pathname: rewrittenPath,
      subdomain,
      setGuestCookie,
      cookieDomain,
    };
  }

  return {
    action: 'next',
    setGuestCookie,
    cookieDomain,
  };
}
