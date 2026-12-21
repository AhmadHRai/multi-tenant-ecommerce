import { Prisma, PrismaClient } from '@prisma/client';

/**
 * A variant is in stock if inventory is untracked or stock > 0.
 */
export const IN_STOCK_VARIANT_WHERE: Prisma.ProductVariantWhereInput = {
  OR: [{ trackInventory: false }, { stock: { gt: 0 } }],
};

/**
 * A product is in stock if at least one of its variants is in stock.
 */
export const IN_STOCK_PRODUCT_WHERE: Prisma.ProductWhereInput = {
  variants: { some: IN_STOCK_VARIANT_WHERE },
};

export function isVariantInStock(variant: {
  trackInventory: boolean;
  stock: number;
}): boolean {
  return !variant.trackInventory || variant.stock > 0;
}

export function isProductInStock(product: {
  variants: ReadonlyArray<{ trackInventory: boolean; stock: number }>;
}): boolean {
  return product.variants.some(isVariantInStock);
}

/**
 * Returns IDs of published products that have at least one in-stock variant
 * with a genuine discount (`compareAtPrice > price`).
 */
export async function findInStockHotDealProductIds(
  prisma: Pick<PrismaClient, '$queryRaw'>,
): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT DISTINCT p.id
    FROM "Product" p
    INNER JOIN "Vendor" vd ON vd.id = p."vendorId"
    INNER JOIN "ProductVariant" v ON v."productId" = p.id
    WHERE p.status = 'published'
      AND vd.status = 'active'
      AND (v."trackInventory" = false OR v.stock > 0)
      AND v."compareAtPrice" IS NOT NULL
      AND v."compareAtPrice" > v.price
  `;
  return rows.map((r) => r.id);
}
