import { Prisma } from '@prisma/client';
import type { PrismaDbClient } from './prisma.service';

/**
 * Public-safe ProductVariant select that excludes merchant COGS (`costPrice`).
 */
export const PUBLIC_VARIANT_SELECT = {
  id: true,
  productId: true,
  sku: true,
  price: true,
  compareAtPrice: true,
  barcode: true,
  trackInventory: true,
  stock: true,
  attributes: true,
  isDefault: true,
} satisfies Prisma.ProductVariantSelect;

/**
 * Public-safe Vendor select that excludes internal moderation metadata
 * (`suspensionReason`, `suspendedAt`, `suspendedById`).
 */
export const PUBLIC_VENDOR_SELECT = {
  id: true,
  slug: true,
  name: true,
  description: true,
  status: true,
  logoUrl: true,
  bannerUrl: true,
  flatShippingFee: true,
} satisfies Prisma.VendorSelect;

/**
 * Canonical sorted `ProductVariant` aggregate stock synchronizer.
 * Always locks `ProductVariant` rows in ascending ID order to prevent deadlocks
 * and stale overwrites across Inventory, Orders, Checkout, and Purchasing.
 */
export async function syncVariantsAggregateStock(
  tx: PrismaDbClient,
  variantIds: Iterable<string>,
): Promise<Map<string, number>> {
  const sortedIds = Array.from(new Set(variantIds)).sort();
  const result = new Map<string, number>();
  if (sortedIds.length === 0) {
    return result;
  }

  await tx.$queryRaw`
    SELECT id FROM "ProductVariant"
    WHERE id = ANY(${sortedIds}::text[])
    ORDER BY id ASC
    FOR UPDATE
  `;

  const levels = await tx.inventoryLevel.findMany({
    where: {
      variantId: { in: sortedIds },
      warehouse: { isActive: true },
    },
    select: { variantId: true, onHand: true, reserved: true },
  });

  const totals = new Map<string, number>();
  for (const id of sortedIds) {
    totals.set(id, 0);
  }
  for (const row of levels) {
    const avail = Math.max(0, row.onHand - row.reserved);
    totals.set(row.variantId, (totals.get(row.variantId) ?? 0) + avail);
  }

  for (const variantId of sortedIds) {
    const totalAvailable = totals.get(variantId) ?? 0;
    await tx.productVariant.update({
      where: { id: variantId },
      data: { stock: totalAvailable },
    });
    result.set(variantId, totalAvailable);
  }

  return result;
}

/**
 * Cycle-safe, depth-bounded recursive descendant lookup for categories.
 */
export async function getCategoryDescendantIds(
  prisma: PrismaDbClient,
  rootCategoryId: string,
  maxDepth = 20,
): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    WITH RECURSIVE CategoryTree(id, depth) AS (
      SELECT id, 0 FROM "Category" WHERE id = ${rootCategoryId}
      UNION
      SELECT c.id, ct.depth + 1
      FROM "Category" c
      INNER JOIN CategoryTree ct ON c."parentId" = ct.id
      WHERE ct.depth < ${maxDepth}
    )
    SELECT DISTINCT id FROM CategoryTree;
  `;
  return rows.map((r) => r.id);
}
