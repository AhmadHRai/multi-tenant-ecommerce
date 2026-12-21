export const RESERVED_VENDOR_SLUGS: ReadonlySet<string> = new Set([
  'www',
  'api',
  'admin',
  'dashboard',
  'account',
  'login',
  'register',
  'cart',
  'checkout',
  'products',
  'product',
  'category',
  'categories',
  'compare',
  'wishlist',
  'orders',
  'order-completed',
  'contact',
  'faq',
  'shipping',
  'returns',
  'privacy',
  'terms',
  'auth',
  'static',
  'assets',
  'cdn',
  'mail',
  'support',
  'help',
  'status',
  'blog',
  'app',
  'store',
  'shop',
  'vendor',
  'vendors',
]);

const VENDOR_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface SlugValidationResult {
  readonly valid: boolean;
  readonly error?: string;
}

export function validateVendorSlug(rawSlug: string): SlugValidationResult {
  const slug = rawSlug.trim().toLowerCase();

  if (slug.length < 3) {
    return {
      valid: false,
      error: 'Store slug must be at least 3 characters long.',
    };
  }

  if (slug.length > 48) {
    return {
      valid: false,
      error: 'Store slug must be 48 characters or fewer.',
    };
  }

  if (!VENDOR_SLUG_REGEX.test(slug)) {
    return {
      valid: false,
      error:
        'Use only lowercase letters, numbers, and single hyphens between words.',
    };
  }

  if (RESERVED_VENDOR_SLUGS.has(slug)) {
    return {
      valid: false,
      error: `"${slug}" is a reserved platform route. Please choose another slug.`,
    };
  }

  return { valid: true };
}

export function slugifyStoreName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}
