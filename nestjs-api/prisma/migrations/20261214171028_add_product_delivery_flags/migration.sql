-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "fastDelivery" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "freeShipping" BOOLEAN NOT NULL DEFAULT false;
