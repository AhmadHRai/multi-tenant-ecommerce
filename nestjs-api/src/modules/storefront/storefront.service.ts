import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  Prisma,
  ProductStatus,
  ReviewStatus,
  StoreSectionType,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import { UpdateVendorThemeDto } from './dto/update-vendor-theme.dto';
import { CreateStoreSectionDto } from './dto/create-store-section.dto';
import { UpdateStoreSectionDto } from './dto/update-store-section.dto';
import { UpdateSocialLinksDto } from './dto/update-social-links.dto';
import { UpdatePoliciesDto } from './dto/update-policies.dto';
import { validateSectionConfigByType } from '../../common/decorators/validate-section-config.decorator';
import {
  IN_STOCK_PRODUCT_WHERE,
  isProductInStock,
} from '../../common/prisma/product-filters';

@Injectable()
export class StorefrontService {
  constructor(private readonly prisma: PrismaService) {}

  async getVendorTheme(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { theme: true },
    });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor.theme || { themeName: 'default-light', mode: 'light' };
  }

  async updateVendorTheme(vendorId: string, dto: UpdateVendorThemeDto) {
    const existingVendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { theme: true },
    });
    if (!existingVendor) throw new NotFoundException('Vendor not found');

    const themeJson: Record<string, unknown> = {
      themeName: dto.themeName,
      mode: dto.mode,
    };
    if (dto.announcementBar !== undefined) {
      themeJson.announcementBar = dto.announcementBar;
    }

    await this.prisma.vendor.update({
      where: { id: vendorId },
      data: { theme: themeJson as Prisma.InputJsonValue },
    });

    return { success: true };
  }

  async isActiveVendorMember(
    userId: string,
    vendorId: string,
  ): Promise<boolean> {
    const membership = await this.prisma.vendorMember.findUnique({
      where: {
        userId_vendorId: {
          userId,
          vendorId,
        },
      },
      select: {
        status: true,
        user: { select: { status: true } },
      },
    });
    return (
      membership?.status === VendorMemberStatus.active &&
      membership.user.status === UserStatus.active
    );
  }

  async getVendorSectionsForActor(vendorId: string, userId?: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { status: true },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const isMember = userId
      ? await this.isActiveVendorMember(userId, vendorId)
      : false;

    if (!isMember && vendor.status !== VendorStatus.active) {
      throw new NotFoundException('Vendor not found');
    }

    return this.getVendorSections(vendorId, isMember);
  }

  async getVendorSections(vendorId: string, isOwner: boolean) {
    const sections = await this.prisma.storeSection.findMany({
      where: {
        vendorId,
        ...(isOwner ? {} : { isVisible: true }),
      },
      orderBy: { order: 'asc' },
    });

    const PRODUCT_SECTION_TYPES = [
      'hero',
      'product_shelf',
      'hot_deals',
      'new_arrivals',
    ];
    const allProductIds = [
      ...new Set(
        sections
          .filter((s) => PRODUCT_SECTION_TYPES.includes(s.type))
          .flatMap((s) => {
            if (
              s.type === 'new_arrivals' &&
              (s.config as Record<string, unknown>).mode === 'auto'
            ) {
              return []; // Skip auto mode products, they are resolved separately
            }
            return (
              ((s.config as Record<string, unknown>).productIds as string[]) ??
              []
            );
          }),
      ),
    ];

    const products = allProductIds.length
      ? await this.prisma.product.findMany({
          where: {
            id: { in: allProductIds },
            vendorId,
            status: ProductStatus.published,
            vendor: { status: VendorStatus.active },
            ...(isOwner ? {} : IN_STOCK_PRODUCT_WHERE),
          },
          select: {
            id: true,
            title: true,
            description: true,
            basePrice: true,
            fastDelivery: true,
            freeShipping: true,
            avgRating: true,
            images: { take: 1, orderBy: { order: 'asc' } },
            vendorId: true,
            categoryId: true,
          },
        })
      : [];

    const productMap = new Map(products.map((p) => [p.id, p]));

    return Promise.all(
      sections.map(async (section) => {
        const result: Record<string, unknown> = { ...section };

        if (PRODUCT_SECTION_TYPES.includes(section.type)) {
          if (
            section.type === 'new_arrivals' &&
            (section.config as Record<string, unknown>).mode === 'auto'
          ) {
            result.resolvedProducts = await this.resolveNewArrivalsAuto(
              vendorId,
              ((section.config as Record<string, unknown>).limit as number) ||
                8,
              isOwner,
            );
          } else {
            const pIds =
              ((section.config as Record<string, unknown>)
                .productIds as string[]) || [];
            result.resolvedProducts = pIds
              .map((id) => productMap.get(id))
              .filter(Boolean);
          }
        }

        if (section.type === 'testimonials') {
          result.resolvedTestimonials = await this.resolveTestimonials(
            vendorId,
            section.config as Record<string, unknown>,
          );
        }

        // Add category resolution for category_showcase
        if (section.type === 'category_showcase') {
          const catIds =
            ((section.config as Record<string, unknown>)
              .categoryIds as string[]) || [];
          const categories = catIds.length
            ? await this.prisma.category.findMany({
                where: { id: { in: catIds } },
                select: { id: true, name: true, slug: true },
              })
            : [];
          const catMap = new Map(categories.map((c) => [c.id, c]));
          result.resolvedCategories = catIds
            .map((id) => catMap.get(id))
            .filter(Boolean);
        }

        return result;
      }),
    );
  }

  async resolveNewArrivalsAuto(
    vendorId: string,
    limit: number,
    isOwner = false,
  ) {
    return this.prisma.product.findMany({
      where: {
        vendorId,
        status: ProductStatus.published,
        vendor: { status: VendorStatus.active },
        ...(isOwner ? {} : IN_STOCK_PRODUCT_WHERE),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        description: true,
        basePrice: true,
        fastDelivery: true,
        freeShipping: true,
        avgRating: true,
        images: { take: 1, orderBy: { order: 'asc' } },
        vendorId: true,
        categoryId: true,
      },
    });
  }

  async resolveTestimonials(vendorId: string, config: Record<string, unknown>) {
    const limit = (config.limit as number) || 3;
    const minRating = (config.minRating as number) || 4;

    return this.prisma.review.findMany({
      where: {
        product: {
          vendorId,
          status: ProductStatus.published,
          vendor: { status: VendorStatus.active },
        },
        rating: { gte: minRating },
        status: ReviewStatus.published,
      },
      orderBy: [{ rating: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      select: {
        id: true,
        title: true,
        body: true,
        rating: true,
        createdAt: true,
        user: { select: { name: true } },
        product: { select: { title: true } },
      },
    });
  }

  private extractSectionProductIds(
    type: StoreSectionType,
    config: unknown,
  ): string[] {
    if (!config || typeof config !== 'object') return [];
    const c = config as Record<string, unknown>;
    if (type === StoreSectionType.new_arrivals && c.mode !== 'manual') {
      return [];
    }
    if (
      type === StoreSectionType.hero ||
      type === StoreSectionType.product_shelf ||
      type === StoreSectionType.hot_deals ||
      type === StoreSectionType.new_arrivals
    ) {
      return Array.isArray(c.productIds)
        ? c.productIds.filter((id): id is string => typeof id === 'string')
        : [];
    }
    return [];
  }

  private async validateSectionProducts(
    vendorId: string,
    type: StoreSectionType,
    config: unknown,
  ): Promise<void> {
    const productIds = [
      ...new Set(this.extractSectionProductIds(type, config)),
    ];
    if (productIds.length === 0) return;

    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, vendorId },
      select: {
        id: true,
        title: true,
        status: true,
        variants: {
          select: { trackInventory: true, stock: true },
        },
      },
    });

    if (products.length !== productIds.length) {
      throw new BadRequestException(
        'One or more selected products do not exist or do not belong to this vendor.',
      );
    }

    const unpublished = products.filter((p) => p.status !== 'published');
    if (unpublished.length > 0) {
      throw new BadRequestException(
        `Cannot feature unpublished products in ${type}: ${unpublished.map((p) => p.title).join(', ')}`,
      );
    }

    const outOfStock = products.filter((p) => !isProductInStock(p));
    if (outOfStock.length > 0) {
      throw new BadRequestException(
        `Cannot feature out-of-stock products in ${type}: ${outOfStock.map((p) => p.title).join(', ')}`,
      );
    }
  }

  async createSection(vendorId: string, dto: CreateStoreSectionDto) {
    const count = await this.prisma.storeSection.count({ where: { vendorId } });
    if (count >= 15)
      throw new BadRequestException(
        'Maximum of 15 sections allowed per store.',
      );

    await this.validateSectionProducts(vendorId, dto.type, dto.config);

    const maxOrderRes = await this.prisma.storeSection.aggregate({
      where: { vendorId },
      _max: { order: true },
    });
    const nextOrder = (maxOrderRes._max.order ?? -1) + 1;

    return this.prisma.storeSection.create({
      data: {
        vendorId,
        type: dto.type,
        title: dto.title,
        isVisible: dto.isVisible ?? true,
        config: dto.config as Prisma.InputJsonValue,
        order: nextOrder,
      },
    });
  }

  async updateSection(
    vendorId: string,
    sectionId: string,
    dto: UpdateStoreSectionDto,
  ) {
    const section = await this.prisma.storeSection.findUnique({
      where: { id: sectionId },
    });
    if (!section || section.vendorId !== vendorId) {
      throw new NotFoundException('Section not found');
    }

    if (dto.config !== undefined) {
      try {
        validateSectionConfigByType(section.type, dto.config);
      } catch (err: unknown) {
        throw new BadRequestException((err as Error).message);
      }
      await this.validateSectionProducts(vendorId, section.type, dto.config);
    }

    return this.prisma.storeSection.update({
      where: { id: sectionId },
      data: {
        title: dto.title !== undefined ? dto.title : section.title,
        isVisible:
          dto.isVisible !== undefined ? dto.isVisible : section.isVisible,
        config: (dto.config !== undefined
          ? dto.config
          : section.config) as Prisma.InputJsonValue,
      },
    });
  }

  async deleteSection(vendorId: string, sectionId: string) {
    const section = await this.prisma.storeSection.findUnique({
      where: { id: sectionId },
    });
    if (!section || section.vendorId !== vendorId) {
      throw new NotFoundException('Section not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.storeSection.delete({ where: { id: sectionId } });
      const remainingSections = await tx.storeSection.findMany({
        where: { vendorId },
        orderBy: { order: 'asc' },
      });
      for (let i = 0; i < remainingSections.length; i++) {
        const remaining = remainingSections[i];
        if (remaining && remaining.order !== i) {
          await tx.storeSection.update({
            where: { id: remaining.id },
            data: { order: i },
          });
        }
      }
    });

    return { success: true };
  }

  async reorderSections(vendorId: string, sectionIds: string[]) {
    const existingSections = await this.prisma.storeSection.findMany({
      where: { vendorId },
      select: { id: true },
    });

    if (existingSections.length !== sectionIds.length) {
      throw new BadRequestException('Mismatch in section count');
    }

    const existingIds = new Set(existingSections.map((s) => s.id));
    for (const id of sectionIds) {
      if (!existingIds.has(id)) {
        throw new BadRequestException(
          `Section ID ${id} is invalid or doesn't belong to this vendor`,
        );
      }
    }

    await this.prisma.$transaction(
      sectionIds.map((id, index) =>
        this.prisma.storeSection.update({
          where: { id },
          data: { order: index },
        }),
      ),
    );

    return { success: true };
  }

  async updateSocialLinks(vendorId: string, dto: UpdateSocialLinksDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { socialLinks: true },
    });
    if (!vendor) throw new NotFoundException('Vendor not found');

    const socialLinks = {
      ...((vendor.socialLinks as Record<string, string>) || {}),
    };

    if (dto.instagram !== undefined)
      socialLinks.instagram = dto.instagram.trim();
    if (dto.twitter !== undefined) socialLinks.twitter = dto.twitter.trim();
    if (dto.facebook !== undefined) socialLinks.facebook = dto.facebook.trim();
    if (dto.tiktok !== undefined) socialLinks.tiktok = dto.tiktok.trim();
    if (dto.youtube !== undefined) socialLinks.youtube = dto.youtube.trim();

    for (const key of Object.keys(socialLinks)) {
      if (!socialLinks[key] || !socialLinks[key].trim()) {
        delete socialLinks[key];
      }
    }

    await this.prisma.vendor.update({
      where: { id: vendorId },
      data: { socialLinks },
    });
    return { success: true, socialLinks };
  }

  async updatePolicies(vendorId: string, dto: UpdatePoliciesDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) throw new NotFoundException('Vendor not found');

    const data: { returnPolicy?: string; shippingPolicy?: string } = {};
    if (dto.returnPolicy !== undefined) data.returnPolicy = dto.returnPolicy;
    if (dto.shippingPolicy !== undefined)
      data.shippingPolicy = dto.shippingPolicy;

    await this.prisma.vendor.update({
      where: { id: vendorId },
      data,
    });
    return { success: true };
  }
}
