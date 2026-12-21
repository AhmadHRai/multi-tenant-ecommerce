import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ProductVariantsService } from './product-variants.service';
import { ProductsQueryService } from './products-query.service';
import { ProductModerationService } from './product-moderation.service';
import {
  CreateProductDto,
  CreateProductImageDto,
  CreateProductVariantDto,
} from './dto/create-product.dto';
import {
  UpdateProductDto,
  UpdateProductVariantDto,
} from './dto/update-product.dto';
import {
  AdminProductsQueryDto,
  AdminUpdateProductStatusDto,
} from './dto/admin-products.dto';
import { Prisma, ProductStatus } from '@prisma/client';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
} from '../../common/dto/pagination.dto';

const VENDOR_PRODUCT_SELECT = {
  id: true,
  vendorId: true,
  categoryId: true,
  title: true,
  description: true,
  specifications: true,
  status: true,
  moderationReason: true,
  moderatedAt: true,
  basePrice: true,
  fastDelivery: true,
  freeShipping: true,
  avgRating: true,
  reviewCount: true,
  createdAt: true,
  updatedAt: true,
  variants: true,
  images: {
    include: { variant: { select: { sku: true } } },
    orderBy: { order: 'asc' as const },
  },
  category: true,
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService {
  constructor(
    private prisma: PrismaService,
    private productVariants: ProductVariantsService,
    private productsQuery: ProductsQueryService,
    private productModeration: ProductModerationService,
  ) {}

  // ────────────────────────────────────────────────────────────────────────────
  // VENDOR SCOPED METHODS
  // ────────────────────────────────────────────────────────────────────────────

  async create(vendorId: string, createProductDto: CreateProductDto) {
    const { variants, images, ...productData } = createProductDto;

    if (productData.status === ProductStatus.suspended) {
      throw new ForbiddenException(
        'Cannot create a product with suspended status',
      );
    }

    // Verify category exists
    const category = await this.prisma.category.findUnique({
      where: { id: productData.categoryId },
    });
    if (!category) {
      throw new BadRequestException('Invalid category ID');
    }

    // Verify SKUs are unique within this vendor (and within the request payload)
    if (variants && variants.length > 0) {
      const skus = variants.map((v) => v.sku);
      const uniqueSkus = new Set(skus);
      if (uniqueSkus.size !== skus.length) {
        throw new ConflictException(
          'Duplicate SKU values provided in request payload',
        );
      }
      const existingVariants = await this.prisma
        .forVendor(vendorId)
        .productVariant.findMany({
          where: { vendorId, sku: { in: skus } },
        });
      if (existingVariants.length > 0) {
        throw new ConflictException(
          `SKUs already exist for this vendor: ${existingVariants.map((v) => v.sku).join(', ')}`,
        );
      }
    }

    return this.prisma.vendorTransaction(vendorId, async (tx) => {
      // 1. Create Product
      const product = await tx.product.create({
        data: {
          ...productData,
          vendorId,
        },
      });

      const createdVariantsMap = new Map<string, string>(); // sku -> variantId

      // Ensure vendor has a default active warehouse for initial InventoryLevel rows
      const defaultWarehouse =
        await this.productVariants.getOrCreateDefaultWarehouse(tx, vendorId);

      // 2. Create Variants + initial InventoryLevel
      if (variants && variants.length > 0) {
        for (const variantDto of variants) {
          const initialStock = Math.max(0, variantDto.stock ?? 0);
          const variant = await tx.productVariant.create({
            data: {
              productId: product.id,
              vendorId,
              sku: variantDto.sku,
              barcode: variantDto.barcode ?? null,
              price: variantDto.price,
              compareAtPrice: variantDto.compareAtPrice ?? null,
              costPrice: variantDto.costPrice ?? 0,
              trackInventory: variantDto.trackInventory ?? true,
              stock: initialStock,
              attributes: (variantDto.attributes ??
                {}) as Prisma.InputJsonValue,
              isDefault: variantDto.isDefault ?? false,
            },
          });
          await tx.inventoryLevel.create({
            data: {
              vendorId,
              variantId: variant.id,
              warehouseId: defaultWarehouse.id,
              onHand: initialStock,
              reserved: 0,
              incoming: 0,
            },
          });
          createdVariantsMap.set(variantDto.sku, variant.id);
        }
      }

      // 3. Create Images
      if (images && images.length > 0) {
        for (const imageDto of images) {
          let variantId: string | null = null;
          if (imageDto.variantSku) {
            variantId = createdVariantsMap.get(imageDto.variantSku) || null;
            if (!variantId) {
              throw new BadRequestException(
                `Image references unknown variant SKU: ${imageDto.variantSku}`,
              );
            }
          }

          await tx.productImage.create({
            data: {
              productId: product.id,
              variantId,
              url: imageDto.url,
              order: imageDto.order ?? 0,
            },
          });
        }
      }

      return tx.product.findUnique({
        where: { id: product.id },
        include: { variants: true, images: true },
      });
    });
  }

  async findAllByVendor(vendorId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const db = this.prisma.forVendor(vendorId);
    const where = { vendorId };

    const [items, total] = await Promise.all([
      db.product.findMany({
        where,
        skip,
        take: limit,
        select: VENDOR_PRODUCT_SELECT,
        orderBy: { createdAt: 'desc' },
      }),
      db.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOneByVendor(vendorId: string, productId: string) {
    const product = await this.prisma.forVendor(vendorId).product.findUnique({
      where: { id: productId },
      select: VENDOR_PRODUCT_SELECT,
    });

    if (!product || product.vendorId !== vendorId) {
      throw new NotFoundException(`Product not found`);
    }

    return product;
  }

  async update(
    vendorId: string,
    productId: string,
    updateProductDto: UpdateProductDto,
  ) {
    // Verify ownership
    const existingProduct = await this.findOneByVendor(vendorId, productId);
    this.productVariants.assertProductNotSuspended(existingProduct.status);

    const { variants, images, ...productData } = updateProductDto;

    if (productData.status === ProductStatus.suspended) {
      throw new ForbiddenException(
        'Only platform moderation can suspend a product',
      );
    }

    if (
      productData.status === null ||
      productData.title === null ||
      productData.categoryId === null ||
      productData.description === null
    ) {
      throw new BadRequestException('Required product fields cannot be null');
    }

    return this.prisma.vendorTransaction(vendorId, async (tx) => {
      // Lock Product row FOR UPDATE to prevent TOCTOU races with admin moderation
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; status: ProductStatus }>
      >`
        SELECT id, status FROM "Product"
        WHERE id = ${productId} AND "vendorId" = ${vendorId}
        FOR UPDATE
      `;
      const lockedProduct = lockedRows[0];
      if (!lockedProduct) {
        throw new NotFoundException(`Product with ID ${productId} not found`);
      }
      this.productVariants.assertProductNotSuspended(lockedProduct.status);

      // 1. Update basic product fields
      await tx.product.update({
        where: { id: productId },
        data: productData,
      });

      // 2. Handle variants if provided
      if (variants !== undefined) {
        const incomingSkus = variants.map((v) => v.sku);
        if (new Set(incomingSkus).size !== incomingSkus.length) {
          throw new ConflictException(
            'Duplicate SKU values provided in request payload',
          );
        }

        const existingVariantIds = existingProduct.variants.map((v) => v.id);
        const incomingVariantIds = variants
          .filter((v) => v.id)
          .map((v) => v.id as string);

        // Delete variants that are no longer in the list
        const variantsToDelete = existingVariantIds.filter(
          (id) => !incomingVariantIds.includes(id),
        );
        for (const variantId of variantsToDelete) {
          try {
            await tx.productVariant.delete({ where: { id: variantId } });
          } catch (e) {
            if (
              e &&
              typeof e === 'object' &&
              'code' in e &&
              (e as Record<string, unknown>).code === 'P2003'
            ) {
              throw new BadRequestException(
                `Cannot remove a variant that is linked to existing orders. Set stock to 0 instead.`,
              );
            }
            throw e;
          }
        }

        // Upsert remaining variants
        for (const variantDto of variants) {
          if (variantDto.id && existingVariantIds.includes(variantDto.id)) {
            const skuCollision = await tx.productVariant.findUnique({
              where: {
                vendorId_sku: {
                  vendorId,
                  sku: variantDto.sku,
                },
              },
              select: { id: true },
            });
            if (skuCollision && skuCollision.id !== variantDto.id) {
              throw new ConflictException(
                `SKU ${variantDto.sku} already exists for this vendor`,
              );
            }

            // Update existing variant (stock is managed via InventoryLevel, not overwritten directly)
            await tx.productVariant.update({
              where: { id: variantDto.id },
              data: {
                sku: variantDto.sku,
                barcode:
                  variantDto.barcode !== undefined
                    ? variantDto.barcode
                    : undefined,
                price: variantDto.price,
                compareAtPrice:
                  variantDto.compareAtPrice !== undefined
                    ? variantDto.compareAtPrice
                    : undefined,
                costPrice:
                  variantDto.costPrice !== undefined
                    ? variantDto.costPrice
                    : undefined,
                trackInventory:
                  variantDto.trackInventory !== undefined
                    ? variantDto.trackInventory
                    : undefined,
                attributes: (variantDto.attributes ??
                  {}) as Prisma.InputJsonValue,
                isDefault: variantDto.isDefault ?? false,
              },
            });
          } else {
            // Check SKU uniqueness within this vendor for new variants
            const existingSku = await tx.productVariant.findUnique({
              where: {
                vendorId_sku: {
                  vendorId,
                  sku: variantDto.sku,
                },
              },
            });
            if (existingSku) {
              throw new ConflictException(
                `SKU ${variantDto.sku} already exists for this vendor`,
              );
            }

            const defaultWh =
              await this.productVariants.getOrCreateDefaultWarehouse(
                tx,
                vendorId,
              );

            const initialStock = Math.max(0, variantDto.stock ?? 0);
            const createdVariant = await tx.productVariant.create({
              data: {
                productId,
                vendorId,
                sku: variantDto.sku,
                barcode: variantDto.barcode ?? null,
                price: variantDto.price,
                compareAtPrice: variantDto.compareAtPrice ?? null,
                costPrice: variantDto.costPrice ?? 0,
                trackInventory: variantDto.trackInventory ?? true,
                stock: initialStock,
                attributes: (variantDto.attributes ??
                  {}) as Prisma.InputJsonValue,
                isDefault: variantDto.isDefault ?? false,
              },
            });
            await tx.inventoryLevel.create({
              data: {
                vendorId,
                variantId: createdVariant.id,
                warehouseId: defaultWh.id,
                onHand: initialStock,
                reserved: 0,
                incoming: 0,
              },
            });
          }
        }
      }

      // 3. Handle images if provided — delete all and recreate
      if (images !== undefined) {
        // Fetch the current state of variants (after upserts above)
        const currentVariants = await tx.productVariant.findMany({
          where: { productId },
        });
        const skuToId = new Map(currentVariants.map((v) => [v.sku, v.id]));

        // Delete all existing images
        await tx.productImage.deleteMany({ where: { productId } });

        // Recreate from incoming list
        for (const imageDto of images) {
          let variantId: string | null = null;
          if (imageDto.variantSku) {
            variantId = skuToId.get(imageDto.variantSku) ?? null;
            if (!variantId) {
              throw new BadRequestException(
                `Image references unknown variant SKU: ${imageDto.variantSku}`,
              );
            }
          }

          await tx.productImage.create({
            data: {
              productId,
              variantId,
              url: imageDto.url,
              order: imageDto.order ?? 0,
            },
          });
        }
      }

      // Return updated product with all relations
      return tx.product.findUnique({
        where: { id: productId },
        include: {
          variants: true,
          images: {
            include: { variant: { select: { sku: true } } },
            orderBy: { order: 'asc' },
          },
        },
      });
    });
  }

  async softDelete(vendorId: string, productId: string) {
    // Verify ownership
    const existingProduct = await this.findOneByVendor(vendorId, productId);
    this.productVariants.assertProductNotSuspended(
      existingProduct.status,
      'Suspended products cannot be archived or deleted by the store',
    );

    return this.prisma.forVendor(vendorId).product.update({
      where: { id: productId },
      data: { status: ProductStatus.archived },
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // ADMIN MODERATION METHODS
  // ────────────────────────────────────────────────────────────────────────────

  // ────────────────────────────────────────────────────────────────────────────
  // ADMIN MODERATION (DELEGATED)
  // ────────────────────────────────────────────────────────────────────────────

  findAllAdmin(query: AdminProductsQueryDto = {}) {
    return this.productModeration.findAllAdmin(query);
  }

  findOneAdmin(id: string) {
    return this.productModeration.findOneAdmin(id);
  }

  updateStatusByAdmin(
    id: string,
    dto: AdminUpdateProductStatusDto,
    actorId: string,
  ) {
    return this.productModeration.updateStatusByAdmin(id, dto, actorId);
  }

  deleteByAdmin(id: string, actorId: string) {
    return this.productModeration.deleteByAdmin(id, actorId);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // VENDOR SCOPED - VARIANTS & IMAGES MANAGEMENT (DELEGATED)
  // ────────────────────────────────────────────────────────────────────────────

  addVariant(
    vendorId: string,
    productId: string,
    createVariantDto: CreateProductVariantDto,
  ) {
    return this.productVariants.addVariant(
      vendorId,
      productId,
      createVariantDto,
    );
  }

  updateVariant(
    vendorId: string,
    productId: string,
    variantId: string,
    updateVariantDto: UpdateProductVariantDto,
  ) {
    return this.productVariants.updateVariant(
      vendorId,
      productId,
      variantId,
      updateVariantDto,
    );
  }

  removeVariant(vendorId: string, productId: string, variantId: string) {
    return this.productVariants.removeVariant(vendorId, productId, variantId);
  }

  addImage(
    vendorId: string,
    productId: string,
    createImageDto: CreateProductImageDto,
  ) {
    return this.productVariants.addImage(vendorId, productId, createImageDto);
  }

  removeImage(vendorId: string, productId: string, imageId: string) {
    return this.productVariants.removeImage(vendorId, productId, imageId);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PUBLIC METHODS (DELEGATED)
  // ────────────────────────────────────────────────────────────────────────────

  findAllPublic(query: PaginationQueryDto = {}) {
    return this.productsQuery.findAllPublic(query);
  }

  findFeaturedPublic(query: PaginationQueryDto = {}) {
    return this.productsQuery.findFeaturedPublic(query);
  }

  findHotDealsPublic(query: PaginationQueryDto = {}) {
    return this.productsQuery.findHotDealsPublic(query);
  }

  findOnePublic(id: string) {
    return this.productsQuery.findOnePublic(id);
  }

  findPublicByVendorSlug(vendorSlug: string, query: PaginationQueryDto = {}) {
    return this.productsQuery.findPublicByVendorSlug(vendorSlug, query);
  }

  findPublicByCategorySlug(
    categorySlug: string,
    query: PaginationQueryDto = {},
  ) {
    return this.productsQuery.findPublicByCategorySlug(categorySlug, query);
  }
}
