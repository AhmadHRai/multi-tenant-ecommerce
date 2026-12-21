import { describe, expect, it } from 'vitest';

import { sanitizeRedirect } from '@/shared/auth/redirect';

describe('sanitizeRedirect', () => {
  it('preserves safe relative paths with query strings and hashes', () => {
    expect(sanitizeRedirect('/checkout')).toBe('/checkout');
    expect(sanitizeRedirect('  /dashboard/products?status=draft#top  ')).toBe(
      '/dashboard/products?status=draft#top'
    );
  });

  it('returns fallback for missing or non-slash-prefixed targets', () => {
    expect(sanitizeRedirect(undefined)).toBe('/account');
    expect(sanitizeRedirect(null)).toBe('/account');
    expect(sanitizeRedirect('')).toBe('/account');
    expect(sanitizeRedirect('https://evil.example/phish')).toBe('/account');
    expect(sanitizeRedirect('javascript:alert(1)')).toBe('/account');
    expect(sanitizeRedirect('dashboard', '/home')).toBe('/home');
  });

  it('rejects protocol-relative //, backslash, and control-character bypasses', () => {
    expect(sanitizeRedirect('//evil.example')).toBe('/account');
    expect(sanitizeRedirect('/\\evil.example')).toBe('/account');
    expect(sanitizeRedirect('/checkout\\..\\evil')).toBe('/account');
    expect(sanitizeRedirect('/checkout\r\nSet-Cookie: evil=1')).toBe('/account');
    expect(sanitizeRedirect('/checkout\u0000')).toBe('/account');
    expect(sanitizeRedirect('/checkout\u007f')).toBe('/account');
  });

  it('prevents self-redirect loops back to auth routes', () => {
    expect(sanitizeRedirect('/login')).toBe('/account');
    expect(sanitizeRedirect('/login/callback?code=1')).toBe('/account');
    expect(sanitizeRedirect('/register')).toBe('/account');
    expect(sanitizeRedirect('/register/verify')).toBe('/account');
  });
});
