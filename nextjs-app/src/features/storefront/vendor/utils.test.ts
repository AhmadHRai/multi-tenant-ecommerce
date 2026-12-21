import { describe, expect, it } from 'vitest';

import {
  buildVendorHref,
  resolveAnnouncementBar,
  resolveVendorBasePath,
  resolveVendorDataTheme,
  sanitizeCssColor,
  sanitizeRelativeHref,
  validateSocialLinks,
} from '@/features/storefront/vendor/utils';

describe('vendor storefront utils', () => {
  describe('sanitizeCssColor', () => {
    it('accepts valid 3, 6, and 8 digit hex colors and rejects CSS injection', () => {
      expect(sanitizeCssColor('#fff')).toBe('#fff');
      expect(sanitizeCssColor('#112233')).toBe('#112233');
      expect(sanitizeCssColor('#112233aa')).toBe('#112233aa');
      expect(
        sanitizeCssColor('red), url(https://evil.example/px)')
      ).toBeUndefined();
      expect(sanitizeCssColor('javascript:alert(1)')).toBeUndefined();
    });
  });

  describe('resolveVendorDataTheme', () => {
    it('resolves valid themeName and mode', () => {
      expect(
        resolveVendorDataTheme({ themeName: 'catppuccin', mode: 'dark' })
      ).toBe('catppuccin-dark');
      expect(
        resolveVendorDataTheme({ themeName: 'modern-minimal', mode: 'light' })
      ).toBe('modern-minimal-light');
    });

    it('falls back to default-light for null, legacy, or invalid theme names', () => {
      expect(resolveVendorDataTheme(null)).toBe('default-light');
      expect(resolveVendorDataTheme({ primaryColor: '#ff0000' })).toBe(
        'default-light'
      );
      expect(
        resolveVendorDataTheme({ themeName: 'not-a-theme', mode: 'dark' })
      ).toBe('default-dark');
    });
  });

  describe('resolveAnnouncementBar', () => {
    it('returns config when enabled with non-empty text and sanitizes colors', () => {
      expect(
        resolveAnnouncementBar({
          announcementBar: {
            enabled: true,
            text: 'Free shipping over $50',
            backgroundColor: '#111111',
            textColor: 'not-a-hex',
          },
        })
      ).toEqual({
        enabled: true,
        text: 'Free shipping over $50',
        backgroundColor: '#111111',
        textColor: '',
      });
    });

    it('returns null when disabled or blank', () => {
      expect(
        resolveAnnouncementBar({
          announcementBar: { enabled: false, text: 'Sale!' },
        })
      ).toBeNull();
      expect(
        resolveAnnouncementBar({
          announcementBar: { enabled: true, text: '   ' },
        })
      ).toBeNull();
    });
  });

  describe('validateSocialLinks', () => {
    it('keeps valid HTTPS platform URLs including www.x.com and strips invalid ones', () => {
      expect(
        validateSocialLinks({
          instagram: 'https://instagram.com/acme',
          twitter: 'https://www.x.com/acme',
          facebook: 'https://facebook.com/',
          tiktok: 'https://www.tiktok.com/@acme',
          youtube: 'javascript:alert(1)',
        })
      ).toEqual({
        instagram: 'https://instagram.com/acme',
        twitter: 'https://www.x.com/acme',
        tiktok: 'https://www.tiktok.com/@acme',
      });

      expect(
        validateSocialLinks({
          twitter: 'https://x.com/acme',
        })
      ).toEqual({
        twitter: 'https://x.com/acme',
      });
    });
  });

  describe('sanitizeRelativeHref', () => {
    it('allows relative paths and rejects external, protocol-relative, backslash, or control chars', () => {
      expect(sanitizeRelativeHref('/products?sort=newest')).toBe(
        '/products?sort=newest'
      );
      expect(sanitizeRelativeHref('https://evil.com')).toBe('/products');
      expect(sanitizeRelativeHref('//evil.com')).toBe('/products');
      expect(sanitizeRelativeHref('/\\evil.com')).toBe('/products');
      expect(sanitizeRelativeHref('/products\r\n')).toBe('/products');
      expect(sanitizeRelativeHref('javascript:alert(1)')).toBe('/products');
    });
  });

  describe('resolveVendorBasePath & buildVendorHref', () => {
    it('returns empty basePath on matching subdomain hosts and /{slug} on root hosts', () => {
      expect(resolveVendorBasePath('demo-store', 'demo-store.localhost:3001')).toBe('');
      expect(
        resolveVendorBasePath('demo-store', 'demo-store.shop.example', 'shop.example')
      ).toBe('');
      expect(resolveVendorBasePath('demo-store', 'localhost:3001')).toBe(
        '/demo-store'
      );
      expect(
        resolveVendorBasePath('demo-store', 'other-store.localhost:3001')
      ).toBe('/demo-store');
    });

    it('prefixes relative paths when basePath is set without double-prefixing', () => {
      expect(buildVendorHref('/demo-store', '/')).toBe('/demo-store');
      expect(buildVendorHref('/demo-store', '/products?sort=newest')).toBe(
        '/demo-store/products?sort=newest'
      );
      expect(buildVendorHref('/demo-store', '/demo-store/policies')).toBe(
        '/demo-store/policies'
      );
      expect(buildVendorHref('', '/products')).toBe('/products');
    });
  });
});
