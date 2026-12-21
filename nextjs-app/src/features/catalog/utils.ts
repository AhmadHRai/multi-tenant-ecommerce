import type {
  ProductImageItem,
  ProductItem,
  ProductVariantItem,
  VariantAttributes,
} from '@/features/catalog/types';
import { computeDiscountPercent, toDecimalNumber } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';

/**
 * Picks the primary purchasable variant: prefers default in-stock variant,
 * then any in-stock variant, then default variant, then first variant.
 */
export function getPrimaryVariant(
  product: ProductItem
): ProductVariantItem | null {
  if (product.variants.length === 0) return null;

  const defaultInStock = product.variants.find(
    (v) => v.isDefault && (v.trackInventory === false || v.stock > 0)
  );
  if (defaultInStock) return defaultInStock;

  const anyInStock = product.variants.find(
    (v) => v.trackInventory === false || v.stock > 0
  );
  if (anyInStock) return anyInStock;

  const defaultVariant = product.variants.find((v) => v.isDefault);
  return defaultVariant ?? product.variants[0] ?? null;
}

export function getVariantAvailableStock(variant: ProductVariantItem | null): number {
  if (!variant) return 0;
  if (variant.trackInventory === false) return 999;
  return Math.max(0, variant.stock);
}

export function getProductTotalStock(product: ProductItem): number {
  if (product.variants.length === 0) return 0;
  return product.variants.reduce(
    (sum, variant) => sum + getVariantAvailableStock(variant),
    0
  );
}

/**
 * Returns the resolved primary image URL for a product (or specific variant),
 * falling back to product-level images if the variant has no dedicated images.
 */
export function getProductPrimaryImage(
  product: Pick<ProductItem, 'images'>,
  variantId?: string | null
): string | null {
  const images = getOrderedImagesForVariant(product.images, variantId);
  const first = images[0];
  return first ? resolveMediaUrl(first.url) : null;
}

/**
 * Returns all product images sorted by `order` ascending without hiding any
 * thumbnails.
 */
export function getSortedProductImages(
  images: readonly ProductImageItem[]
): readonly ProductImageItem[] {
  return [...images].sort((a, b) => a.order - b.order);
}

const VISUAL_ATTRIBUTE_KEYS = [
  'color',
  'colour',
  'finish',
  'model',
  'style',
  'material',
  'pattern',
] as const;

function getAttributeValueCaseInsensitive(
  attributes: VariantAttributes,
  targetKeyLower: string
): string | null {
  for (const [rawKey, rawValue] of Object.entries(attributes)) {
    if (rawKey.trim().toLowerCase() !== targetKeyLower) continue;
    if (rawValue === null || rawValue === undefined) return null;
    const normalized = String(rawValue).trim().toLowerCase();
    return normalized.length > 0 ? normalized : null;
  }
  return null;
}

/**
 * Resolves the best matching image ID in `images` for a selected variant:
 * 1. Exact `img.variantId === selectedVariantId` match.
 * 2. Sibling variant sharing a visual attribute (e.g. Color, Finish, Model)
 *    that has a directly linked image.
 * 3. First product-level image (`variantId === null`) if none matched.
 */
export function findImageIdForVariant(
  images: readonly ProductImageItem[],
  variants: readonly ProductVariantItem[],
  selectedVariantId: string | null
): string | null {
  if (!selectedVariantId || images.length === 0) return null;

  const sorted = getSortedProductImages(images);

  // 1. Direct variant-to-image link
  const direct = sorted.find((img) => img.variantId === selectedVariantId);
  if (direct) return direct.id;

  // 2. Sibling variant sharing a visual attribute (e.g. Color: Black across sizes)
  const selectedVariant = variants.find((v) => v.id === selectedVariantId);
  if (selectedVariant) {
    const linkedVariantIds = new Set(
      sorted
        .map((img) => img.variantId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    );

    if (linkedVariantIds.size > 0) {
      for (const visualKey of VISUAL_ATTRIBUTE_KEYS) {
        const selectedVal = getAttributeValueCaseInsensitive(
          selectedVariant.attributes,
          visualKey
        );
        if (!selectedVal) continue;

        const sibling = variants.find(
          (v) =>
            v.id !== selectedVariantId &&
            linkedVariantIds.has(v.id) &&
            getAttributeValueCaseInsensitive(v.attributes, visualKey) ===
              selectedVal
        );
        if (sibling) {
          const siblingImage = sorted.find((img) => img.variantId === sibling.id);
          if (siblingImage) return siblingImage.id;
        }
      }
    }
  }

  // 3. Fallback to first product-level image
  const productLevel = sorted.find((img) => img.variantId === null);
  return productLevel?.id ?? null;
}

/**
 * Selects variant-linked images when available, otherwise falls back to
 * product-level images (`variantId === null`), then all images.
 */
export function getOrderedImagesForVariant(
  images: readonly ProductImageItem[],
  variantId?: string | null
): readonly ProductImageItem[] {
  const sorted = getSortedProductImages(images);
  if (variantId) {
    const variantImages = sorted.filter((img) => img.variantId === variantId);
    if (variantImages.length > 0) {
      return variantImages;
    }
  }
  const productLevel = sorted.filter((img) => img.variantId === null);
  return productLevel.length > 0 ? productLevel : sorted;
}

/**
 * Computes the real price range and best real discount across a product's variants.
 * Never fabricates a compare-at price.
 */
export function getProductPricingSummary(product: ProductItem): {
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly displayPrice: number;
  readonly compareAtPrice: number | null;
  readonly discountPercent: number | null;
} {
  if (product.variants.length === 0) {
    const base = toDecimalNumber(product.basePrice);
    return {
      minPrice: base,
      maxPrice: base,
      displayPrice: base,
      compareAtPrice: null,
      discountPercent: null,
    };
  }

  let minPrice = Number.POSITIVE_INFINITY;
  let maxPrice = 0;

  for (const variant of product.variants) {
    const price = toDecimalNumber(variant.price);
    if (price < minPrice) minPrice = price;
    if (price > maxPrice) maxPrice = price;
  }

  if (!Number.isFinite(minPrice)) {
    minPrice = toDecimalNumber(product.basePrice);
  }

  const primary = getPrimaryVariant(product);
  const displayPrice = primary ? toDecimalNumber(primary.price) : minPrice;
  const rawCompareAt = primary?.compareAtPrice ?? null;
  const discountPercent = computeDiscountPercent(displayPrice, rawCompareAt);
  const compareAtPrice =
    discountPercent !== null && rawCompareAt !== null
      ? toDecimalNumber(rawCompareAt)
      : null;

  return {
    minPrice,
    maxPrice,
    displayPrice,
    compareAtPrice,
    discountPercent,
  };
}

/**
 * Returns true ONLY if at least one variant has a genuine `compareAtPrice > price`.
 */
export function hasRealDiscount(product: ProductItem): boolean {
  return product.variants.some(
    (v) => computeDiscountPercent(v.price, v.compareAtPrice) !== null
  );
}

/**
 * Computes the ordered union of attribute keys and their unique string values
 * across a list of variants.
 */
export function extractAttributeUnion(
  variants: readonly { readonly attributes: VariantAttributes }[]
): ReadonlyArray<{ readonly key: string; readonly values: readonly string[] }> {
  const map = new Map<string, Set<string>>();

  for (const variant of variants) {
    for (const [rawKey, rawValue] of Object.entries(variant.attributes)) {
      if (rawValue === null || rawValue === undefined || rawValue === '') {
        continue;
      }
      const key = rawKey.trim();
      if (!key) continue;
      const value = String(rawValue);
      let set = map.get(key);
      if (!set) {
        set = new Set<string>();
        map.set(key, set);
      }
      set.add(value);
    }
  }

  return Array.from(map.entries()).map(([key, values]) => ({
    key,
    values: Array.from(values),
  }));
}

const SAFE_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

/**
 * Formats a vendor storefront URL pointing to `{slug}.localhost:3001` in dev
 * or `https://{slug}.{NEXT_PUBLIC_ROOT_DOMAIN}` in production.
 */
export function getVendorStorefrontUrl(slug: string): string {
  const trimmed = slug.trim().toLowerCase();
  if (!SAFE_SLUG_PATTERN.test(trimmed)) {
    return '/products';
  }
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  if (rootDomain && rootDomain.length > 0 && rootDomain !== 'localhost') {
    return `https://${trimmed}.${rootDomain}`;
  }
  return `http://${trimmed}.localhost:3001`;
}
