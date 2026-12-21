/**
 * Sanitizes a post-auth redirect target to prevent open redirects (including
 * backslash bypasses like `/\evil.com`) and self-redirects back to auth pages.
 */
export function sanitizeRedirect(
  target: string | undefined | null,
  fallback = '/account'
): string {
  if (!target) return fallback;
  const trimmed = target.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const base = 'https://mtecom.invalid';
    const parsed = new URL(trimmed, base);
    if (parsed.origin !== base) {
      return fallback;
    }

    const pathname = parsed.pathname;
    if (
      pathname === '/login' ||
      pathname.startsWith('/login/') ||
      pathname === '/register' ||
      pathname.startsWith('/register/')
    ) {
      return fallback;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
