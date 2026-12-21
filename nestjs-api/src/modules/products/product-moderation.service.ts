import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  Prisma,
  ProductStatus,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import {
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import {
  AdminProductsQueryDto,
  AdminUpdateProductStatusDto,
} from './dto/admin-products.dto';

const ADMIN_PRODUCT_INCLUDE = {
  variants: true,
  images: {
    include: { variant: { select: { sku: true } } },
    orderBy: { order: 'asc' as const },
  },
  category: true,
  vendor: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      logoUrl: true,
    },
  },
  moderatedBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async findAllAdmin(query: AdminProductsQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);
    const search = query.search?.trim();
    const where: Prisma.ProductWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.vendorId) {
      where.vendorId = query.vendorId;
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { vendor: { name: { contains: search, mode: 'insensitive' } } },
        {
          variants: {
            some: { sku: { contains: search, mode: 'insensitive' } },
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        include: ADMIN_PRODUCT_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOneAdmin(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: ADMIN_PRODUCT_INCLUDE,
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async updateStatusByAdmin(
    id: string,
    dto: AdminUpdateProductStatusDto,
    actorId: string,
  ) {
    const trimmedReason = dto.reason?.trim() || null;
    if (dto.status === ProductStatus.suspended && !trimmedReason) {
      throw new BadRequestException(
        'A moderation reason is required when suspending a product',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        include: { vendor: { select: { id: true, name: true, status: true } } },
      });
      if (!existing) {
        throw new NotFoundException('Product not found');
      }
      if (existing.vendor.status === VendorStatus.deleted) {
        throw new ConflictException(
          'Cannot moderate products belonging to a deleted vendor',
        );
      }
      if (
        existing.status === ProductStatus.suspended &&
        dto.status === ProductStatus.archived
      ) {
        throw new BadRequestException(
          'Restore the suspended product to published before archiving, or delete it permanently.',
        );
      }

      const now = new Date();
      const data: Prisma.ProductUpdateInput = {
        status: dto.status,
      };

      if (dto.status === ProductStatus.suspended) {
        data.moderationReason = trimmedReason;
        data.moderatedAt = now;
        data.moderatedBy = { connect: { id: actorId } };
      } else if (dto.status === ProductStatus.published) {
        data.moderationReason = null;
        data.moderatedAt = null;
        data.moderatedBy = { disconnect: true };
      } else {
        data.moderationReason = trimmedReason;
        data.moderatedAt = now;
        data.moderatedBy = { connect: { id: actorId } };
      }

      const updated = await tx.product.update({
        where: { id },
        data,
        include: ADMIN_PRODUCT_INCLUDE,
      });

      await this.audit.log(tx, {
        actorId,
        vendorId: existing.vendorId,
        action: 'product.status_updated_by_admin',
        entityType: 'Product',
        entityId: id,
        before: {
          status: existing.status,
          moderationReason: existing.moderationReason,
        },
        after: {
          status: updated.status,
          moderationReason: updated.moderationReason,
        },
      });

      const isSuspending =
        dto.status === ProductStatus.suspended &&
        existing.status !== ProductStatus.suspended;
      const isRestoringFromSuspension =
        existing.status === ProductStatus.suspended &&
        dto.status === ProductStatus.published;

      if (isSuspending || isRestoringFromSuspension) {
        const activeOwners = await tx.vendorMember.findMany({
          where: {
            vendorId: existing.vendorId,
            status: VendorMemberStatus.active,
            role: { slug: 'owner' },
            user: { status: UserStatus.active },
          },
          select: { userId: true },
        });

        const notifType = isSuspending
          ? NotificationType.product_suspended
          : NotificationType.product_restored;
        const message = isSuspending
          ? `Product "${existing.title}" was suspended by platform moderation.${trimmedReason ? ` Reason: ${trimmedReason}` : ''}`
          : `Product "${existing.title}" was restored by platform moderation and is published again.`;

        if (activeOwners.length > 0) {
          await tx.notification.createMany({
            data: activeOwners.map((owner) => ({
              userId: owner.userId,
              type: notifType,
              message,
              link: `/dashboard/products`,
            })),
          });

          for (const owner of activeOwners) {
            await this.outbox.enqueue(tx, {
              aggregateType: 'Product',
              aggregateId: id,
              eventType: isSuspending
                ? 'product.suspended'
                : 'product.restored',
              payload: {
                userId: owner.userId,
                vendorId: existing.vendorId,
                productId: id,
                title: isSuspending ? 'Product Suspended' : 'Product Restored',
                message,
              },
            });
          }
        }
      }

      return updated;
    });
  }

  async deleteByAdmin(id: string, actorId: string) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Product" WHERE id = ${id} FOR UPDATE
        `;
        if (locked.length === 0) {
          throw new NotFoundException('Product not found');
        }

        const product = await tx.product.findUnique({
          where: { id },
          select: {
            id: true,
            vendorId: true,
            title: true,
            status: true,
            vendor: { select: { featuredProductIds: true } },
            variants: { select: { id: true } },
          },
        });
        if (!product) {
          throw new NotFoundException('Product not found');
        }
        if (product.status === ProductStatus.published) {
          throw new BadRequestException(
            'Cannot permanently delete a published product. Suspend or archive it first.',
          );
        }

        const variantIds = product.variants.map((v) => v.id);
        if (variantIds.length > 0) {
          const [
            orderRefs,
            poRefs,
            transferRefs,
            movementRefs,
            activeStockRefs,
          ] = await Promise.all([
            tx.orderItem.count({
              where: { productVariantId: { in: variantIds } },
            }),
            tx.purchaseOrderItem.count({
              where: { variantId: { in: variantIds } },
            }),
            tx.stockTransferItem.count({
              where: { variantId: { in: variantIds } },
            }),
            tx.stockMovement.count({
              where: { variantId: { in: variantIds } },
            }),
            tx.inventoryLevel.count({
              where: {
                variantId: { in: variantIds },
                OR: [{ reserved: { gt: 0 } }, { incoming: { gt: 0 } }],
              },
            }),
          ]);

          if (
            orderRefs + poRefs + transferRefs + movementRefs + activeStockRefs >
            0
          ) {
            throw new ConflictException(
              'Product has order or inventory history and cannot be permanently deleted; suspend it instead.',
            );
          }
        }

        if (product.vendor.featuredProductIds.includes(id)) {
          await tx.vendor.update({
            where: { id: product.vendorId },
            data: {
              featuredProductIds: product.vendor.featuredProductIds.filter(
                (fid) => fid !== id,
              ),
            },
          });
        }

        await tx.product.delete({ where: { id } });

        await this.audit.log(tx, {
          actorId,
          vendorId: product.vendorId,
          action: 'product.deleted_by_admin',
          entityType: 'Product',
          entityId: id,
          before: {
            title: product.title,
            status: product.status,
          },
        });

        return {
          success: true,
          message: 'Product permanently deleted.',
        };
      }),
    );
  }
}
