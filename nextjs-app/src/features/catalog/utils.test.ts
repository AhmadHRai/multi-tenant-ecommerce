import { describe, expect, it } from 'vitest';

import type { ProductItem } from '@/features/catalog/types';
import {
  extractAttributeUnion,
  findImageIdForVariant,
  getOrderedImagesForVariant,
  getPrimaryVariant,
  getProductPricingSummary,
  getSortedProductImages,
  getVendorStorefrontUrl,
  hasRealDiscount,
} from '@/features/catalog/utils';

function makeProduct(overrides: Partial<ProductItem> = {}): ProductItem {
  return {
    id: 'prod-1',
    vendorId: 'vendor-1',
    categoryId: 'cat-1',
    title: 'Mechanical Keyboard',
    description: 'Tactile aluminum keyboard',
    status: 'published',
    basePrice: '120.00',
    avgRating: 4.8,
    reviewCount: 12,
    createdAt: '2026-01-01T00:00:00.000Z',
    variants: [
      {
        id: 'var-1',
        productId: 'prod-1',
        sku: 'KB-BLK-65',
        price: '120.00',
        compareAtPrice: null,
        stock: 10,
        attributes: { Switch: 'Tactile', Layout: '65%' },
        isDefault: true,
      },
    ],
    images: [
      { id: 'img-1', productId: 'prod-1', variantId: null, url: '/static/a.webp', order: 1 },
      { id: 'img-2', productId: 'prod-1', variantId: 'var-2', url: '/static/b.webp', order: 0 },
    ],
    ...overrides,
  };
}

describe('catalog utils', () => {
  it('never fabricates a discount when compareAtPrice is absent or <= price', () => {
    const noCompare = makeProduct();
    expect(hasRealDiscount(noCompare)).toBe(false);
    expect(getProductPricingSummary(noCompare).discountPercent).toBeNull();
    expect(getProductPricingSummary(noCompare).compareAtPrice).toBeNull();

    const lowerCompare = makeProduct({
      variants: [
        {
          id: 'var-1',
          productId: 'prod-1',
          sku: 'KB-1',
          price: '100.00',
          compareAtPrice: '90.00',
          stock: 5,
          attributes: {},
          isDefault: true,
        },
      ],
    });
    expect(hasRealDiscount(lowerCompare)).toBe(false);
    expect(getProductPricingSummary(lowerCompare).discountPercent).toBeNull();
  });

  it('computes real discount percentage when compareAtPrice > price', () => {
    const discounted = makeProduct({
      variants: [
        {
          id: 'var-1',
          productId: 'prod-1',
          sku: 'KB-1',
          price: '80.00',
          compareAtPrice: '100.00',
          stock: 5,
          attributes: {},
          isDefault: true,
        },
      ],
    });
    expect(hasRealDiscount(discounted)).toBe(true);
    const summary = getProductPricingSummary(discounted);
    expect(summary.discountPercent).toBe(20);
    expect(summary.compareAtPrice).toBe(100);
  });

  it('extracts union of arbitrary variant attribute keys', () => {
    const union = extractAttributeUnion([
      { attributes: { RAM: '16GB', Storage: '512GB' } },
      { attributes: { RAM: '32GB', Storage: '1TB', Finish: 'Silver' } },
    ]);
    expect(union).toEqual([
      { key: 'RAM', values: ['16GB', '32GB'] },
      { key: 'Storage', values: ['512GB', '1TB'] },
      { key: 'Finish', values: ['Silver'] },
    ]);
  });

  it('selects variant-linked images and falls back to product-level images', () => {
    const product = makeProduct();
    expect(getOrderedImagesForVariant(product.images, 'var-2').map((i) => i.id)).toEqual([
      'img-2',
    ]);
    expect(getOrderedImagesForVariant(product.images, 'var-1').map((i) => i.id)).toEqual([
      'img-1',
    ]);
  });

  it('finds direct and sibling visual-attribute images for a selected variant', () => {
    const product = makeProduct({
      variants: [
        {
          id: 'var-s-white',
          productId: 'prod-1',
          sku: 'TSHIRT-S-WHITE',
          price: '24.99',
          stock: 10,
          attributes: { Size: 'S', Color: 'White' },
          isDefault: true,
        },
        {
          id: 'var-s-black',
          productId: 'prod-1',
          sku: 'TSHIRT-S-BLACK',
          price: '24.99',
          stock: 10,
          attributes: { Size: 'S', Color: 'Black' },
          isDefault: false,
        },
        {
          id: 'var-m-black',
          productId: 'prod-1',
          sku: 'TSHIRT-M-BLACK',
          price: '24.99',
          stock: 5,
          attributes: { Size: 'M', Color: 'Black' },
          isDefault: false,
        },
      ],
      images: [
        { id: 'img-white', productId: 'prod-1', variantId: 'var-s-white', url: '/static/white.png', order: 0 },
        { id: 'img-black', productId: 'prod-1', variantId: 'var-s-black', url: '/static/black.png', order: 1 },
      ],
    });
    const sorted = getSortedProductImages(product.images);
    expect(findImageIdForVariant(sorted, product.variants, 'var-s-black')).toBe('img-black');
    expect(findImageIdForVariant(sorted, product.variants, 'var-m-black')).toBe('img-black');
    expect(findImageIdForVariant(sorted, product.variants, 'var-s-white')).toBe('img-white');
  });

  it('picks an in-stock variant over an out-of-stock default variant', () => {
    const product = makeProduct({
      variants: [
        {
          id: 'var-out',
          productId: 'prod-1',
          sku: 'SKU-OUT',
          price: '50.00',
          stock: 0,
          attributes: { Size: 'S' },
          isDefault: true,
        },
        {
          id: 'var-in',
          productId: 'prod-1',
          sku: 'SKU-IN',
          price: '55.00',
          stock: 4,
          attributes: { Size: 'M' },
          isDefault: false,
        },
      ],
    });
    expect(getPrimaryVariant(product)?.id).toBe('var-in');
  });

  it('validates vendor slugs when constructing storefront URLs', () => {
    expect(getVendorStorefrontUrl('nordic-atelier')).toBe(
      'http://nordic-atelier.localhost:3001'
    );
    expect(getVendorStorefrontUrl('../evil/path')).toBe('/products');
  });
});
