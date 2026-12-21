import type {
  BannerConfig,
  CategoryShowcaseConfig,
  HeroConfig,
  HotDealsConfig,
  NewArrivalsConfig,
  ProductShelfConfig,
  RichTextConfig,
  TestimonialsConfig,
} from '@/features/storefront/vendor/types';
import { sanitizeCssColor } from '@/features/storefront/vendor/utils';

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value
    : undefined;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function asEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function parseHeroConfig(raw: Record<string, unknown>): HeroConfig {
  return {
    layout: asEnum(raw.layout, ['centered', 'left-aligned', 'split'], 'centered'),
    backgroundType: asEnum(
      raw.backgroundType,
      ['color', 'gradient', 'image'],
      'color'
    ),
    backgroundColor: sanitizeCssColor(raw.backgroundColor),
    gradientFrom: sanitizeCssColor(raw.gradientFrom),
    gradientTo: sanitizeCssColor(raw.gradientTo),
    backgroundImageUrl: asOptionalString(raw.backgroundImageUrl),
    overlayOpacity:
      typeof raw.overlayOpacity === 'number' && Number.isFinite(raw.overlayOpacity)
        ? raw.overlayOpacity
        : undefined,
    title: asString(raw.title, 'Welcome'),
    subtitle: asOptionalString(raw.subtitle),
    ctaText: asOptionalString(raw.ctaText),
    ctaLink: asOptionalString(raw.ctaLink),
    textColor:
      raw.textColor === 'light' || raw.textColor === 'dark'
        ? raw.textColor
        : undefined,
    productIds: asStringArray(raw.productIds),
  };
}

export function parseProductShelfConfig(
  raw: Record<string, unknown>
): ProductShelfConfig {
  return {
    productIds: asStringArray(raw.productIds),
    layout: asEnum(
      raw.layout,
      ['carousel', 'grid-2', 'grid-3', 'grid-4'],
      'grid-4'
    ),
    showPrices: asBoolean(raw.showPrices, true),
    showRatings: asBoolean(raw.showRatings, true),
    showAddToCart: asBoolean(raw.showAddToCart, true),
  };
}

export function parseHotDealsConfig(
  raw: Record<string, unknown>
): HotDealsConfig {
  return {
    productIds: asStringArray(raw.productIds),
    layout: asEnum(raw.layout, ['carousel', 'grid-3', 'grid-4'], 'grid-4'),
    badgeText: asString(raw.badgeText, 'HOT DEAL'),
    badgeColor: sanitizeCssColor(raw.badgeColor) ?? '',
    badgeTextColor: sanitizeCssColor(raw.badgeTextColor) ?? '',
    showPrices: asBoolean(raw.showPrices, true),
    showRatings: asBoolean(raw.showRatings, true),
    urgencyText: asOptionalString(raw.urgencyText),
  };
}

export function parseNewArrivalsConfig(
  raw: Record<string, unknown>
): NewArrivalsConfig {
  return {
    mode: asEnum(raw.mode, ['auto', 'manual'], 'auto'),
    productIds: asStringArray(raw.productIds),
    limit: asNumber(raw.limit, 8),
    layout: asEnum(raw.layout, ['carousel', 'grid-3', 'grid-4'], 'grid-4'),
    showPrices: asBoolean(raw.showPrices, true),
    showRatings: asBoolean(raw.showRatings, true),
  };
}

export function parseBannerConfig(raw: Record<string, unknown>): BannerConfig {
  return {
    imageUrl: asString(raw.imageUrl),
    altText: asString(raw.altText, 'Promotional banner'),
    link: asOptionalString(raw.link),
    size: asEnum(raw.size, ['small', 'medium', 'full'], 'medium'),
    objectFit: asEnum(raw.objectFit, ['cover', 'contain'], 'cover'),
  };
}

export function parseRichTextConfig(
  raw: Record<string, unknown>
): RichTextConfig {
  return {
    content: asString(raw.content),
    alignment: asEnum(raw.alignment, ['left', 'center', 'right'], 'left'),
    background: asEnum(
      raw.background,
      ['white', 'primary', 'secondary', 'muted'],
      'white'
    ),
    maxWidth: asEnum(raw.maxWidth, ['narrow', 'normal', 'wide'], 'normal'),
  };
}

export function parseCategoryShowcaseConfig(
  raw: Record<string, unknown>
): CategoryShowcaseConfig {
  return {
    categoryIds: asStringArray(raw.categoryIds),
    layout: asEnum(raw.layout, ['grid-2', 'grid-3', 'grid-4'], 'grid-4'),
    showProductCount: asBoolean(raw.showProductCount, true),
    imageSource: asEnum(raw.imageSource, ['first_product', 'none'], 'first_product'),
  };
}

export function parseTestimonialsConfig(
  raw: Record<string, unknown>
): TestimonialsConfig {
  const rawMinRating = raw.minRating;
  const minRating: 3 | 4 | 5 =
    rawMinRating === 3 || rawMinRating === 4 || rawMinRating === 5
      ? rawMinRating
      : 4;
  return {
    limit: asNumber(raw.limit, 3),
    minRating,
    layout: asEnum(raw.layout, ['carousel', 'grid-2', 'grid-3'], 'grid-3'),
    showAvatar: asBoolean(raw.showAvatar, true),
    showDate: asBoolean(raw.showDate, false),
  };
}
