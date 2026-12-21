import { describe, expect, it } from 'vitest';

import {
  slugifyStoreName,
  validateVendorSlug,
} from '@/features/account/slug-validation';

describe('vendor slug validation', () => {
  it('accepts valid lowercase alphanumeric slugs with single hyphens', () => {
    expect(validateVendorSlug('acme-studio')).toEqual({ valid: true });
    expect(validateVendorSlug('store123')).toEqual({ valid: true });
  });

  it('rejects reserved platform slugs', () => {
    expect(validateVendorSlug('admin').valid).toBe(false);
    expect(validateVendorSlug('dashboard').valid).toBe(false);
    expect(validateVendorSlug('account').valid).toBe(false);
    expect(validateVendorSlug('api').valid).toBe(false);
  });

  it('rejects invalid lengths and characters', () => {
    expect(validateVendorSlug('ab').valid).toBe(false);
    expect(validateVendorSlug('-leading').valid).toBe(false);
    expect(validateVendorSlug('trailing-').valid).toBe(false);
    expect(validateVendorSlug('double--hyphen').valid).toBe(false);
    expect(validateVendorSlug('bad_slug').valid).toBe(false);
  });

  it('slugifies store names cleanly', () => {
    expect(slugifyStoreName('Acme Studio & Co.')).toBe('acme-studio-co');
    expect(slugifyStoreName('  Hello   World!  ')).toBe('hello-world');
  });
});
