import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewStatusDto } from './dto/update-review-status.dto';
import { AdminReviewsQueryDto } from './dto/admin-reviews-query.dto';
import {
  NotificationType,
  OrderStatus,
  Prisma,
  ProductStatus,
  ReviewStatus,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async upsertReview(userId: string, createReviewDto: CreateReviewDto) {
    const { productId, orderItemId, rating, title, body, photos } =
      createReviewDto;

    // 1. Verify that orderItem exists, belongs to userId, and is delivered
    const orderItem = await this.prisma.orderItem.findUnique({
      where: { id: orderItemId },
      include: {
        order: true,
        variant: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!orderItem) {
      throw new NotFoundException('Order item not found');
    }

    if (orderItem.order.userId !== userId) {
      throw new BadRequestException('Order does not belong to user');
    }

    if (orderItem.variant.productId !== productId) {
      throw new BadRequestException('Order item does not match product');
    }

    if (orderItem.order.status !== OrderStatus.delivered) {
      throw new BadRequestException(
        'Only delivered orders are eligible for a verified purchase review',
      );
    }

    const existingReview = await this.prisma.review.findUnique({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
      select: { moderatedByPlatform: true },
    });

    if (existingReview?.moderatedByPlatform) {
      throw new ForbiddenException(
        'This review was moderated by platform staff and cannot be modified',
      );
    }

    // 2. Upsert review
    const review = await this.prisma.review.upsert({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
      update: {
        rating,
        title,
        body,
        photos,
        orderItemId,
      },
      create: {
        userId,
        productId,
        orderItemId,
        rating,
        title,
        body,
        photos,
      },
    });

    await this.notifyVendorOwner(
      orderItem.order.vendorId,
      NotificationType.review_received,
      `New review received for product ${orderItem.variant.product.title}`,
      `/dashboard/reviews`,
    );

    await this.updateProductAggregates(productId);

    return review;
  }

  async notifyVendorOwner(
    vendorId: string,
    type: NotificationType,
    message: string,
    link: string,
  ) {
    const vendorMembers = await this.prisma.vendorMember.findMany({
      where: {
        vendorId,
        status: VendorMemberStatus.active,
        role: { slug: 'owner' },
        user: { status: UserStatus.active },
      },
      select: { userId: true },
    });
    if (vendorMembers.length === 0) {
      return;
    }
    await this.prisma.notification.createMany({
      data: vendorMembers.map((member) => ({
        userId: member.userId,
        type,
        message,
        link,
      })),
    });
  }

  private async assertPublicProductVisible(productId: string): Promise<void> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        status: true,
        vendor: { select: { status: true } },
      },
    });
    if (
      !product ||
      product.status !== ProductStatus.published ||
      product.vendor.status !== VendorStatus.active
    ) {
      throw new NotFoundException('Product not found');
    }
  }

  async findByProduct(productId: string, query: PaginationQueryDto = {}) {
    await this.assertPublicProductVisible(productId);
    const { page, limit, skip } = resolvePagination(query);
    const where = { productId, status: ReviewStatus.published };

    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          productId: true,
          userId: true,
          orderItemId: true,
          rating: true,
          title: true,
          body: true,
          photos: true,
          isVerifiedPurchase: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          user: {
            select: { id: true, name: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findByUser(userId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { userId };

    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take: limit,
        include: {
          product: {
            select: { id: true, title: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findAllAdmin(query: AdminReviewsQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);
    const search = query.search?.trim();
    const where: Prisma.ReviewWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.vendorId) {
      where.product = { vendorId: query.vendorId };
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { body: { contains: search, mode: 'insensitive' } },
        { product: { title: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take: limit,
        include: {
          product: {
            select: {
              id: true,
              title: true,
              vendorId: true,
              vendor: { select: { id: true, name: true, slug: true } },
            },
          },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findByVendor(vendorId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { product: { vendorId } };

    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          productId: true,
          userId: true,
          orderItemId: true,
          rating: true,
          title: true,
          body: true,
          photos: true,
          isVerifiedPurchase: true,
          status: true,
          moderatedByPlatform: true,
          moderationReason: true,
          moderatedAt: true,
          createdAt: true,
          updatedAt: true,
          product: { select: { id: true, title: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async updateStatus(
    id: string,
    dto: UpdateReviewStatusDto,
    vendorId?: string,
    actorId?: string,
  ) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: { product: true },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (vendorId) {
      if (review.product.vendorId !== vendorId) {
        throw new BadRequestException('Review does not belong to your vendor');
      }
      if (review.moderatedByPlatform) {
        throw new ForbiddenException(
          'This review was moderated by platform staff and cannot be overridden by the store',
        );
      }
    }

    const isAdminAction = !vendorId;
    const trimmedReason = dto.reason?.trim() || null;

    const data: Prisma.ReviewUpdateInput = {
      status: dto.status,
    };

    if (isAdminAction) {
      if (dto.status === ReviewStatus.published) {
        data.moderatedByPlatform = false;
        data.moderationReason = null;
        data.moderatedAt = null;
        data.moderatedBy = { disconnect: true };
      } else {
        data.moderatedByPlatform = true;
        data.moderationReason = trimmedReason;
        data.moderatedAt = new Date();
        data.moderatedBy = actorId
          ? { connect: { id: actorId } }
          : { disconnect: true };
      }
    }

    const updatedReview = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.review.update({
        where: { id },
        data,
      });

      if (isAdminAction && actorId) {
        await this.audit.log(tx, {
          actorId,
          vendorId: review.product.vendorId,
          action: 'review.status_updated_by_admin',
          entityType: 'Review',
          entityId: id,
          before: {
            status: review.status,
            moderatedByPlatform: review.moderatedByPlatform,
          },
          after: {
            status: saved.status,
            moderatedByPlatform: saved.moderatedByPlatform,
            moderationReason: saved.moderationReason,
          },
        });
      }

      return saved;
    });

    await this.updateProductAggregates(updatedReview.productId);

    return updatedReview;
  }

  async getAggregates(productId: string, skipVisibilityCheck = false) {
    if (!skipVisibilityCheck) {
      await this.assertPublicProductVisible(productId);
    }
    const aggregates = await this.prisma.review.groupBy({
      by: ['rating'],
      where: { productId, status: ReviewStatus.published },
      _count: { rating: true },
    });

    let totalCount = 0;
    let sum = 0;
    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    aggregates.forEach((agg) => {
      const count = agg._count.rating;
      totalCount += count;
      sum += agg.rating * count;
      if (
        agg.rating === 1 ||
        agg.rating === 2 ||
        agg.rating === 3 ||
        agg.rating === 4 ||
        agg.rating === 5
      ) {
        distribution[agg.rating] = count;
      }
    });

    const averageRating =
      totalCount === 0 ? 0 : parseFloat((sum / totalCount).toFixed(1));

    return {
      averageRating,
      totalCount,
      distribution,
    };
  }

  private async updateProductAggregates(productId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE
      `;
      const stats = await tx.review.aggregate({
        where: { productId, status: ReviewStatus.published },
        _avg: { rating: true },
        _count: { rating: true },
      });
      await tx.product.update({
        where: { id: productId },
        data: {
          avgRating: stats._avg.rating ?? 0,
          reviewCount: stats._count.rating,
        },
      });
    });
  }

  async getEligibility(userId: string, productId: string) {
    const orderItem = await this.prisma.orderItem.findFirst({
      where: {
        order: { userId, status: OrderStatus.delivered },
        variant: { productId },
      },
      orderBy: { order: { createdAt: 'desc' } },
    });

    if (!orderItem) {
      return { isEligible: false };
    }

    const existingReview = await this.prisma.review.findUnique({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
    });

    return {
      isEligible: true,
      orderItemId: orderItem.id,
      existingReview,
    };
  }
}
