import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductStatus } from '@prisma/client';
import {
  PrismaDbClient,
  PrismaService,
} from '../../common/prisma/prisma.service';
import {
  CreateProductImageDto,
  CreateProductVariantDto,
} from './dto/create-product.dto';
import { UpdateProductVariantDto } from './dto/update-product.dto';

@Injectable()
export class ProductVariantsService {
  constructor(private readonly prisma: PrismaService) {}

  assertProductNotSuspended(
    status: ProductStatus,
    message = 'Suspended products cannot be modified until restored by platform moderation',
  ): void {
    if (status === ProductStatus.suspended) {
      throw new ForbiddenException(message);
    }
  }

  async getOrCreateDefaultWarehouse(
    tx: PrismaDbClient,
    vendorId: string,
  ): Promise<{ id: string }> {
    const existing = await tx.warehouse.findFirst({
      where: { vendorId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      select: { id: true },
    });
    if (existing) return existing;

    return tx.warehouse.create({
      data: {
        vendorId,
        name: 'Main Warehouse',
        code: 'MAIN',
        isDefault: true,
        isActive: true,
      },
      select: { id: true },
    });
  }

  private async assertVendorProductEditable(
    vendorId: string,
    productId: string,
  ): Promise<void> {
    const product = await this.prisma.forVendor(vendorId).product.findUnique({
      where: { id: productId },
      select: { id: true, vendorId: true, status: true },
    });

    if (!product || product.vendorId !== vendorId) {
      throw new NotFoundException(`Product not found`);
    }

    this.assertProductNotSuspended(product.status);
  }

  async addVariant(
    vendorId: string,
    productId: string,
    createVariantDto: CreateProductVariantDto,
  ) {
    await this.assertVendorProductEditable(vendorId, productId);
    const db = this.prisma.forVendor(vendorId);

    const existing = await db.productVariant.findUnique({
      where: {
        vendorId_sku: {
          vendorId,
          sku: createVariantDto.sku,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        `SKU ${createVariantDto.sku} already exists for this vendor`,
      );
    }

    return this.prisma.vendorTransaction(vendorId, async (tx) => {
      const defaultWh = await this.getOrCreateDefaultWarehouse(tx, vendorId);

      const initialStock = Math.max(0, createVariantDto.stock ?? 0);
      const variant = await tx.productVariant.create({
        data: {
          productId,
          vendorId,
          sku: createVariantDto.sku,
          barcode: createVariantDto.barcode ?? null,
          price: createVariantDto.price,
          compareAtPrice: createVariantDto.compareAtPrice ?? null,
          costPrice: createVariantDto.costPrice ?? 0,
          trackInventory: createVariantDto.trackInventory ?? true,
          stock: initialStock,
          attributes: (createVariantDto.attributes ??
            {}) as Prisma.InputJsonValue,
          isDefault: createVariantDto.isDefault ?? false,
        },
      });

      await tx.inventoryLevel.create({
        data: {
          vendorId,
          variantId: variant.id,
          warehouseId: defaultWh.id,
          onHand: initialStock,
          reserved: 0,
          incoming: 0,
        },
      });

      return variant;
    });
  }

  async updateVariant(
    vendorId: string,
    productId: string,
    variantId: string,
    updateVariantDto: UpdateProductVariantDto,
  ) {
    await this.assertVendorProductEditable(vendorId, productId);
    const db = this.prisma.forVendor(vendorId);

    const variant = await db.productVariant.findUnique({
      where: { id: variantId },
    });
    if (!variant || variant.productId !== productId) {
      throw new NotFoundException(`Variant not found`);
    }

    if (updateVariantDto.sku && updateVariantDto.sku !== variant.sku) {
      const skuCollision = await db.productVariant.findUnique({
        where: {
          vendorId_sku: {
            vendorId,
            sku: updateVariantDto.sku,
          },
        },
        select: { id: true },
      });
      if (skuCollision && skuCollision.id !== variantId) {
        throw new ConflictException(
          `SKU ${updateVariantDto.sku} already exists for this vendor`,
        );
      }
    }

    return db.productVariant.update({
      where: { id: variantId },
      data: {
        sku: updateVariantDto.sku,
        barcode: updateVariantDto.barcode,
        price: updateVariantDto.price,
        compareAtPrice: updateVariantDto.compareAtPrice,
        costPrice: updateVariantDto.costPrice,
        trackInventory: updateVariantDto.trackInventory,
        attributes: updateVariantDto.attributes
          ? (updateVariantDto.attributes as Prisma.InputJsonValue)
          : undefined,
        isDefault: updateVariantDto.isDefault,
      },
    });
  }

  async removeVariant(vendorId: string, productId: string, variantId: string) {
    await this.assertVendorProductEditable(vendorId, productId);
    const db = this.prisma.forVendor(vendorId);
    const variant = await db.productVariant.findUnique({
      where: { id: variantId },
    });
    if (!variant || variant.productId !== productId) {
      throw new NotFoundException('Variant not found');
    }

    // We attempt to delete. If it fails due to Restrict constraint (OrderItems), we catch it
    try {
      await db.productVariant.delete({ where: { id: variantId } });
      return { success: true, message: 'Variant deleted' };
    } catch (e) {
      if (
        e &&
        typeof e === 'object' &&
        'code' in e &&
        (e as Record<string, unknown>).code === 'P2003'
      ) {
        // Prisma foreign key constraint failed
        throw new BadRequestException(
          'Cannot delete variant because it is linked to existing orders. Set stock to 0 instead.',
        );
      }
      throw e;
    }
  }

  async addImage(
    vendorId: string,
    productId: string,
    createImageDto: CreateProductImageDto,
  ) {
    await this.assertVendorProductEditable(vendorId, productId);

    let variantId: string | null = null;
    if (createImageDto.variantSku) {
      const variant = await this.prisma
        .forVendor(vendorId)
        .productVariant.findUnique({
          where: {
            vendorId_sku: {
              vendorId,
              sku: createImageDto.variantSku,
            },
          },
        });
      if (!variant || variant.productId !== productId) {
        throw new BadRequestException(
          `Variant SKU ${createImageDto.variantSku} not found for this product`,
        );
      }
      variantId = variant.id;
    }

    return this.prisma.productImage.create({
      data: {
        productId,
        variantId,
        url: createImageDto.url,
        order: createImageDto.order ?? 0,
      },
    });
  }

  async removeImage(vendorId: string, productId: string, imageId: string) {
    await this.assertVendorProductEditable(vendorId, productId);
    const image = await this.prisma.productImage.findUnique({
      where: { id: imageId },
    });
    if (!image || image.productId !== productId) {
      throw new NotFoundException('Image not found');
    }

    await this.prisma.productImage.delete({ where: { id: imageId } });
    return { success: true };
  }
}
