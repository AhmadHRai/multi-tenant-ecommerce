/*
  Warnings:

  - You are about to drop the column `shippingAddress` on the `Order` table. All the data in the column will be lost.
  - The `photos` column on the `Review` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `shippingAddressSnapshot` to the `CheckoutSession` table without a default value. This is not possible if the table is not empty.
  - Added the required column `shippingAddressSnapshot` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `reason` on the `StockMovement` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "StockMovementReason" AS ENUM ('purchase', 'restock', 'return', 'correction');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'order_cancelled';
ALTER TYPE "NotificationType" ADD VALUE 'return_update';
ALTER TYPE "NotificationType" ADD VALUE 'out_of_stock';
ALTER TYPE "NotificationType" ADD VALUE 'vendor_approved';
ALTER TYPE "NotificationType" ADD VALUE 'vendor_suspended';

-- DropForeignKey
ALTER TABLE "CheckoutSession" DROP CONSTRAINT "CheckoutSession_addressId_fkey";

-- AlterTable
ALTER TABLE "CheckoutSession" ADD COLUMN     "shippingAddressSnapshot" JSONB NOT NULL,
ALTER COLUMN "addressId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "shippingAddress",
ADD COLUMN     "couponId" TEXT,
ADD COLUMN     "shippingAddressSnapshot" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "Review" DROP COLUMN "photos",
ADD COLUMN     "photos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "note" TEXT,
DROP COLUMN "reason",
ADD COLUMN     "reason" "StockMovementReason" NOT NULL;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "aboutText" TEXT,
ADD COLUMN     "featuredProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "VendorMember" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "AttributeDefinitionCategory" (
    "attributeDefinitionId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "AttributeDefinitionCategory_pkey" PRIMARY KEY ("attributeDefinitionId","categoryId")
);

-- AddForeignKey
ALTER TABLE "AttributeDefinitionCategory" ADD CONSTRAINT "AttributeDefinitionCategory_attributeDefinitionId_fkey" FOREIGN KEY ("attributeDefinitionId") REFERENCES "AttributeDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttributeDefinitionCategory" ADD CONSTRAINT "AttributeDefinitionCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckoutSession" ADD CONSTRAINT "CheckoutSession_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE SET NULL ON UPDATE CASCADE;
