import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductStatus, VendorStatus } from '@prisma/client';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
} from '../../common/dto/pagination.dto';
import {
  PUBLIC_VARIANT_SELECT,
  getCategoryDescendantIds,
} from '../../common/prisma/domain-helpers';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  IN_STOCK_PRODUCT_WHERE,
  findInStockHotDealProductIds,
} from '../../common/prisma/product-filters';

const PUBLIC_PRODUCT_SELECT = {
  id: true,
  vendorId: true,
  categoryId: true,
  title: true,
  description: true,
  specifications: true,
  status: true,
  basePrice: true,
  fastDelivery: true,
  freeShipping: true,
  avgRating: true,
  reviewCount: true,
  createdAt: true,
  updatedAt: true,
  vendor: { select: { name: true, slug: true, logoUrl: true } },
  variants: { select: PUBLIC_VARIANT_SELECT },
  images: { orderBy: { order: 'asc' as const } },
  category: { select: { name: true, slug: true } },
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllPublic(query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.published,
      vendor: { status: VendorStatus.active },
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findFeaturedPublic(query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.published,
      vendor: { status: VendorStatus.active },
      ...IN_STOCK_PRODUCT_WHERE,
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
        orderBy: [
          { avgRating: 'desc' },
          { reviewCount: 'desc' },
          { createdAt: 'desc' },
        ],
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findHotDealsPublic(query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const hotIds = await findInStockHotDealProductIds(this.prisma);

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.published,
      vendor: { status: VendorStatus.active },
      ...IN_STOCK_PRODUCT_WHERE,
      id: { in: hotIds },
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOnePublic(id: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        status: ProductStatus.published,
        vendor: { status: VendorStatus.active },
      },
      select: PUBLIC_PRODUCT_SELECT,
    });

    if (!product) {
      throw new NotFoundException(`Product not found`);
    }
    return product;
  }

  async findPublicByVendorSlug(
    vendorSlug: string,
    query: PaginationQueryDto = {},
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.published,
      vendor: { slug: vendorSlug, status: VendorStatus.active },
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findPublicByCategorySlug(
    categorySlug: string,
    query: PaginationQueryDto = {},
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const category = await this.prisma.category.findUnique({
      where: { slug: categorySlug },
    });
    if (!category) {
      return buildPaginatedResponse([], 0, page, limit);
    }

    const categoryIds = await getCategoryDescendantIds(
      this.prisma,
      category.id,
    );

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.published,
      vendor: { status: VendorStatus.active },
      categoryId: { in: categoryIds },
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }
}
