-- Scope ProductVariant.sku per vendor and enforce zero-drift composite FK to Product(id, vendorId)

-- 1. Add composite unique target on Product(id, vendorId)
CREATE UNIQUE INDEX "Product_id_vendorId_key" ON "Product"("id", "vendorId");

-- 2. Denormalize vendorId onto ProductVariant and backfill from Product
ALTER TABLE "ProductVariant" ADD COLUMN "vendorId" TEXT;

UPDATE "ProductVariant" pv
SET "vendorId" = p."vendorId"
FROM "Product" p
WHERE pv."productId" = p."id";

ALTER TABLE "ProductVariant" ALTER COLUMN "vendorId" SET NOT NULL;

-- 3. Drop legacy global SKU uniqueness and single-column Product FK
DROP INDEX IF EXISTS "ProductVariant_sku_key";
ALTER TABLE "ProductVariant" DROP CONSTRAINT IF EXISTS "ProductVariant_productId_fkey";

-- 4. Enforce per-vendor SKU uniqueness and composite Product(id, vendorId) FK
CREATE UNIQUE INDEX "ProductVariant_vendorId_sku_key" ON "ProductVariant"("vendorId", "sku");
CREATE INDEX "ProductVariant_vendorId_idx" ON "ProductVariant"("vendorId");

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_productId_vendorId_fkey"
  FOREIGN KEY ("productId", "vendorId")
  REFERENCES "Product"("id", "vendorId")
  ON DELETE CASCADE
  ON UPDATE CASCADE;
