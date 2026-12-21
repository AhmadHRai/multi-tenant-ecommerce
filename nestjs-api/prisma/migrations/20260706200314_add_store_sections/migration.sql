-- CreateEnum
CREATE TYPE "StoreSectionType" AS ENUM ('hero', 'product_shelf', 'hot_deals', 'new_arrivals', 'banner', 'rich_text', 'category_showcase', 'testimonials');

-- AlterEnum
ALTER TYPE "VendorStatus" ADD VALUE 'deleted';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "specifications" TEXT;

-- AlterTable
ALTER TABLE "StockMovement" ALTER COLUMN "reason" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "returnPolicy" TEXT,
ADD COLUMN     "shippingPolicy" TEXT,
ADD COLUMN     "socialLinks" JSONB;

-- CreateTable
CREATE TABLE "StoreSection" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "type" "StoreSectionType" NOT NULL,
    "title" TEXT,
    "order" INTEGER NOT NULL,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StoreSection_vendorId_order_idx" ON "StoreSection"("vendorId", "order");

-- CreateIndex
CREATE INDEX "StoreSection_vendorId_isVisible_idx" ON "StoreSection"("vendorId", "isVisible");

-- AddForeignKey
ALTER TABLE "StoreSection" ADD CONSTRAINT "StoreSection_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
