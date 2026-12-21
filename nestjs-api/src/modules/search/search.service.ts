import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  getCategoryDescendantIds,
  PUBLIC_VARIANT_SELECT,
} from '../../common/prisma/domain-helpers';
import { SearchQueryDto } from './dto/search-query.dto';
import { Prisma, ProductStatus, VendorStatus } from '@prisma/client';
import { buildPaginatedResponse } from '../../common/dto/pagination.dto';
import {
  IN_STOCK_VARIANT_WHERE,
  findInStockHotDealProductIds,
} from '../../common/prisma/product-filters';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  async search(dto: SearchQueryDto, attributesParams: Record<string, string>) {
    const page = dto.page || 1;
    const limit = dto.limit || 24;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.published,
      vendor: { status: VendorStatus.active },
    };

    if (dto.q) {
      const rawQ = dto.q.trim();
      const safeTokens = rawQ
        .replace(/[^a-zA-Z0-9\u0600-\u06FF\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (safeTokens.length > 0) {
        const searchQuery = safeTokens.join(' & ');
        where.OR = [
          { title: { search: searchQuery } },
          { description: { search: searchQuery } },
        ];
      } else if (rawQ.length > 0) {
        where.OR = [
          { title: { contains: rawQ, mode: 'insensitive' } },
          { description: { contains: rawQ, mode: 'insensitive' } },
        ];
      }
    }

    const categoryIdentifier = dto.categoryId || dto.category;
    if (categoryIdentifier) {
      // Find category by ID or slug
      const cat = await this.prisma.category.findFirst({
        where: {
          OR: [{ id: categoryIdentifier }, { slug: categoryIdentifier }],
        },
      });

      if (!cat) {
        return {
          ...buildPaginatedResponse([], 0, page, limit),
          facets: {
            categories: {},
            vendors: {},
            attributes: {},
          },
        };
      }

      const categoryIds = await getCategoryDescendantIds(this.prisma, cat.id);
      where.categoryId = { in: categoryIds };
    }

    if (dto.vendorId) {
      where.vendorId = dto.vendorId;
    }

    // Variants filter (price, stock, attributes)
    const variantConditions: Prisma.ProductVariantWhereInput[] = [];

    if (dto.minPrice !== undefined || dto.maxPrice !== undefined) {
      const priceFilter: Prisma.DecimalFilter = {};
      if (dto.minPrice !== undefined) priceFilter.gte = dto.minPrice;
      if (dto.maxPrice !== undefined) priceFilter.lte = dto.maxPrice;
      variantConditions.push({ price: priceFilter });
    }

    const requireInStock =
      Boolean(dto.inStock) ||
      dto.collection === 'featured' ||
      dto.collection === 'hot_deals';

    if (requireInStock) {
      variantConditions.push(IN_STOCK_VARIANT_WHERE);
    }

    if (Object.keys(attributesParams).length > 0) {
      for (const [key, value] of Object.entries(attributesParams)) {
        variantConditions.push({
          attributes: {
            path: [key],
            equals: value,
          },
        });
      }
    }

    if (variantConditions.length === 1) {
      where.variants = { some: variantConditions[0] };
    } else if (variantConditions.length > 1) {
      where.variants = { some: { AND: variantConditions } };
    }

    let constrainedIds: string[] | null = null;

    if (dto.collection === 'hot_deals') {
      constrainedIds = await findInStockHotDealProductIds(this.prisma);
    }

    if (dto.rating !== undefined) {
      where.avgRating = { gte: dto.rating };
    }

    if (constrainedIds !== null) {
      where.id = { in: constrainedIds };
    }

    let orderBy:
      | Prisma.ProductOrderByWithRelationInput
      | Prisma.ProductOrderByWithRelationInput[] = {};
    if (dto.sort === 'price_asc') {
      orderBy = { basePrice: 'asc' };
    } else if (dto.sort === 'price_desc') {
      orderBy = { basePrice: 'desc' };
    } else if (dto.sort === 'newest') {
      orderBy = { createdAt: 'desc' };
    } else if (
      dto.sort === 'rating' ||
      (!dto.sort && dto.collection === 'featured')
    ) {
      orderBy = [
        { avgRating: 'desc' },
        { reviewCount: 'desc' },
        { createdAt: 'desc' },
      ];
    } else {
      orderBy = { createdAt: 'desc' };
    }

    const [products, total, categoryGroups, vendorGroups, sampledForAttrs] =
      await Promise.all([
        this.prisma.product.findMany({
          where,
          include: {
            vendor: { select: { id: true, name: true, slug: true } },
            category: { select: { id: true, name: true, slug: true } },
            variants: { select: PUBLIC_VARIANT_SELECT },
            images: true,
          },
          orderBy,
          skip,
          take: limit,
        }),
        this.prisma.product.count({ where }),
        this.prisma.product.groupBy({
          by: ['categoryId'],
          where,
          _count: { _all: true },
        }),
        this.prisma.product.groupBy({
          by: ['vendorId'],
          where,
          _count: { _all: true },
        }),
        this.prisma.product.findMany({
          where,
          select: {
            variants: { select: { attributes: true } },
          },
          take: 500,
        }),
      ]);

    const categoryFacets: Record<string, number> = {};
    for (const row of categoryGroups) {
      if (row.categoryId) {
        categoryFacets[row.categoryId] = row._count._all;
      }
    }

    const vendorFacets: Record<string, number> = {};
    for (const row of vendorGroups) {
      if (row.vendorId) {
        vendorFacets[row.vendorId] = row._count._all;
      }
    }

    const attributeFacets: Record<string, Record<string, number>> = {};
    for (const p of sampledForAttrs) {
      for (const v of p.variants) {
        if (
          v.attributes &&
          typeof v.attributes === 'object' &&
          !Array.isArray(v.attributes)
        ) {
          for (const [key, val] of Object.entries(
            v.attributes as Record<string, unknown>,
          )) {
            if (typeof val === 'string' || typeof val === 'number') {
              const strVal = String(val);
              if (!attributeFacets[key]) attributeFacets[key] = {};
              attributeFacets[key][strVal] =
                (attributeFacets[key][strVal] || 0) + 1;
            }
          }
        }
      }
    }

    const paginated = buildPaginatedResponse(products, total, page, limit);

    return {
      ...paginated,
      facets: {
        categories: categoryFacets,
        vendors: vendorFacets,
        attributes: attributeFacets,
      },
    };
  }
}
