import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProductStatus, VendorStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  PUBLIC_VARIANT_SELECT,
  PUBLIC_VENDOR_SELECT,
} from '../../common/prisma/domain-helpers';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
} from '../../common/dto/pagination.dto';

@Injectable()
export class WishlistService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { userId };

    const [items, total] = await Promise.all([
      this.prisma.wishlistItem.findMany({
        where,
        skip,
        take: limit,
        include: {
          variant: {
            select: {
              ...PUBLIC_VARIANT_SELECT,
              images: {
                orderBy: {
                  order: 'asc',
                },
              },
              product: {
                include: {
                  vendor: { select: PUBLIC_VENDOR_SELECT },
                  images: {
                    orderBy: {
                      order: 'asc',
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.wishlistItem.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async addItem(userId: string, productVariantId: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: productVariantId },
      include: {
        product: {
          select: {
            status: true,
            vendor: { select: { status: true } },
          },
        },
      },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    if (
      variant.product.status !== ProductStatus.published ||
      variant.product.vendor.status !== VendorStatus.active
    ) {
      throw new BadRequestException('This product is not available');
    }

    const existing = await this.prisma.wishlistItem.findUnique({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId,
        },
      },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.wishlistItem.create({
      data: {
        userId,
        productVariantId,
      },
    });
  }

  async removeItem(userId: string, productVariantId: string) {
    const existing = await this.prisma.wishlistItem.findUnique({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId,
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Wishlist item not found');
    }

    await this.prisma.wishlistItem.delete({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId,
        },
      },
    });

    return { success: true };
  }
}
