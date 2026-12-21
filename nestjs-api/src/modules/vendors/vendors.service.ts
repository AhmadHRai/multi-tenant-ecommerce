import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { VendorMembersService } from './vendor-members.service';
import { ApplyVendorDto } from './dto/apply-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { UpdateVendorStatusDto } from './dto/update-vendor-status.dto';
import { AdminVendorsQueryDto } from './dto/admin-vendors-query.dto';
import {
  AddVendorMemberDto,
  UpdateVendorMemberDto,
} from './dto/add-vendor-member.dto';
import { VendorContext } from '../../common/decorators/current-user.decorator';
import {
  NotificationType,
  OrderStatus,
  Prisma,
  UserStatus,
  VendorStatus,
  VendorMemberStatus,
  ProductStatus,
} from '@prisma/client';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';

const IN_FLIGHT_VENDOR_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.pending,
  OrderStatus.confirmed,
  OrderStatus.processing,
  OrderStatus.packed,
  OrderStatus.shipped,
  OrderStatus.return_requested,
  OrderStatus.return_approved,
];

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly vendorMembers: VendorMembersService,
  ) {}

  private async getSystemRoleBySlug(slug: string) {
    const role = await this.prisma.vendorRole.findFirst({
      where: { vendorId: null, slug, isSystem: true },
    });
    if (!role) {
      throw new BadRequestException(
        `System vendor role "${slug}" is not configured. Run database seed.`,
      );
    }
    return role;
  }

  async apply(userId: string, dto: ApplyVendorDto) {
    const existingSlug = await this.prisma.vendor.findUnique({
      where: { slug: dto.slug },
    });
    if (existingSlug) {
      throw new ConflictException('Vendor slug already taken');
    }

    const existingMembership = await this.prisma.vendorMember.findFirst({
      where: { userId },
    });
    if (existingMembership) {
      throw new ConflictException(
        'You already have a vendor account or a pending application',
      );
    }

    const reservedWords = [
      'admin',
      'api',
      'auth',
      'static',
      'dashboard',
      'store',
      'cart',
      'checkout',
      'www',
      'mail',
    ];
    if (reservedWords.includes(dto.slug.toLowerCase())) {
      throw new BadRequestException('Slug is reserved');
    }

    const ownerRole = await this.getSystemRoleBySlug('owner');

    return this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
          status: VendorStatus.pending,
        },
      });

      await tx.vendorMember.create({
        data: {
          userId,
          vendorId: vendor.id,
          roleId: ownerRole.id,
          status: VendorMemberStatus.active,
        },
      });

      await this.audit.log(tx, {
        actorId: userId,
        vendorId: vendor.id,
        action: 'vendor.applied',
        entityType: 'Vendor',
        entityId: vendor.id,
        after: { name: vendor.name, slug: vendor.slug, status: vendor.status },
      });

      return vendor;
    });
  }

  async findMyVendors(userId: string) {
    return this.prisma.vendorMember.findMany({
      where: { userId },
      include: {
        vendor: true,
        role: true,
      },
    });
  }

  async findAllActive(query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { status: VendorStatus.active };

    const [items, total] = await Promise.all([
      this.prisma.vendor.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          logoUrl: true,
          bannerUrl: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.vendor.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findAll(query: AdminVendorsQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);
    const search = query.search?.trim();
    const where: Prisma.VendorWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.vendor.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          members: {
            where: { role: { slug: 'owner' } },
            include: {
              user: {
                select: { name: true, email: true },
              },
              role: {
                select: { id: true, slug: true, name: true },
              },
            },
          },
          _count: {
            select: { products: true, orders: true },
          },
        },
      }),
      this.prisma.vendor.count({ where }),
    ]);

    const vendorIds = items.map((v) => v.id);
    const inFlightRows =
      vendorIds.length > 0
        ? await this.prisma.order.groupBy({
            by: ['vendorId'],
            where: {
              vendorId: { in: vendorIds },
              status: { in: IN_FLIGHT_VENDOR_ORDER_STATUSES },
            },
            _count: { _all: true },
          })
        : [];
    const inFlightMap = new Map(
      inFlightRows.map((row) => [row.vendorId, row._count._all]),
    );

    const enriched = items.map((item) => ({
      ...item,
      inFlightOrdersCount: inFlightMap.get(item.id) ?? 0,
    }));

    return buildPaginatedResponse(enriched, total, page, limit);
  }

  async findBySlug(slug: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { slug },
    });
    if (!vendor || vendor.status === VendorStatus.deleted) {
      throw new NotFoundException('Vendor not found');
    }

    if (vendor.status !== VendorStatus.active) {
      return {
        id: vendor.id,
        slug: vendor.slug,
        name: vendor.name,
        status: vendor.status,
        description: null,
        logoUrl: null,
        bannerUrl: null,
        theme: null,
        flatShippingFee: '0.00',
        featuredProductIds: [],
        aboutText: null,
        socialLinks: null,
        returnPolicy: null,
        shippingPolicy: null,
        suspensionReason: null,
        suspendedAt: null,
        createdAt: vendor.createdAt,
        updatedAt: vendor.updatedAt,
      };
    }

    return {
      id: vendor.id,
      slug: vendor.slug,
      name: vendor.name,
      description: vendor.description,
      status: vendor.status,
      theme: vendor.theme,
      logoUrl: vendor.logoUrl,
      bannerUrl: vendor.bannerUrl,
      flatShippingFee: vendor.flatShippingFee.toFixed(2),
      featuredProductIds: vendor.featuredProductIds,
      aboutText: vendor.aboutText,
      socialLinks: vendor.socialLinks,
      returnPolicy: vendor.returnPolicy,
      shippingPolicy: vendor.shippingPolicy,
      suspensionReason: null,
      suspendedAt: null,
      createdAt: vendor.createdAt,
      updatedAt: vendor.updatedAt,
    };
  }

  async updateStatus(id: string, dto: UpdateVendorStatusDto, actorId?: string) {
    if (dto.status === VendorStatus.deleted) {
      throw new BadRequestException(
        'Cannot set vendor status to deleted via status update',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUnique({ where: { id } });
      if (!vendor) throw new NotFoundException('Vendor not found');
      if (vendor.status === VendorStatus.deleted) {
        throw new ConflictException('Cannot modify a deleted vendor');
      }

      const trimmedReason = dto.reason?.trim() || null;
      const now = new Date();
      const statusUpdateData: Prisma.VendorUpdateInput = {
        status: dto.status,
      };

      if (dto.status === VendorStatus.suspended) {
        statusUpdateData.suspensionReason = trimmedReason;
        statusUpdateData.suspendedAt = now;
        statusUpdateData.suspendedBy = actorId
          ? { connect: { id: actorId } }
          : { disconnect: true };
      } else {
        statusUpdateData.suspensionReason = null;
        statusUpdateData.suspendedAt = null;
        statusUpdateData.suspendedBy = { disconnect: true };
      }

      const updated = await tx.vendor.update({
        where: { id },
        data: statusUpdateData,
      });

      if (dto.status === VendorStatus.active) {
        const existingWh = await tx.warehouse.findFirst({
          where: { vendorId: id },
        });
        if (!existingWh) {
          await tx.warehouse.create({
            data: {
              vendorId: id,
              name: 'Main Warehouse',
              code: 'MAIN',
              isDefault: true,
              isActive: true,
            },
          });
        }
      }

      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          vendorId: id,
          action: 'vendor.status_updated',
          entityType: 'Vendor',
          entityId: id,
          before: {
            status: vendor.status,
            suspensionReason: vendor.suspensionReason,
          },
          after: {
            status: updated.status,
            suspensionReason: updated.suspensionReason,
          },
        });
      }

      if (
        vendor.status !== dto.status &&
        (dto.status === VendorStatus.active ||
          dto.status === VendorStatus.suspended)
      ) {
        const activeOwners = await tx.vendorMember.findMany({
          where: {
            vendorId: id,
            status: VendorMemberStatus.active,
            role: { slug: 'owner' },
            user: { status: UserStatus.active },
          },
          select: { userId: true },
        });

        const notifType =
          dto.status === VendorStatus.active
            ? NotificationType.vendor_approved
            : NotificationType.vendor_suspended;
        const message =
          dto.status === VendorStatus.active
            ? `Your store "${vendor.name}" has been approved and is now active.`
            : `Your store "${vendor.name}" has been suspended.${trimmedReason ? ` Reason: ${trimmedReason}` : ''}`;

        if (activeOwners.length > 0) {
          await tx.notification.createMany({
            data: activeOwners.map((owner) => ({
              userId: owner.userId,
              type: notifType,
              message,
              link: '/dashboard',
            })),
          });

          for (const owner of activeOwners) {
            await this.outbox.enqueue(tx, {
              aggregateType: 'Vendor',
              aggregateId: id,
              eventType:
                dto.status === VendorStatus.active
                  ? 'vendor.approved'
                  : 'vendor.suspended',
              payload: {
                userId: owner.userId,
                vendorId: id,
                title:
                  dto.status === VendorStatus.active
                    ? 'Store Approved'
                    : 'Store Suspended',
                message,
              },
            });
          }
        }
      }

      const { suspendedById, ...safeUpdated } = updated;
      void suspendedById;
      return safeUpdated;
    });
  }

  async deleteVendorByAdmin(id: string, actorId?: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "Vendor" WHERE id = ${id} FOR UPDATE
      `;
      const vendor = await tx.vendor.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              orders: true,
              purchaseOrders: true,
              stockTransfers: true,
              stockMovements: true,
            },
          },
        },
      });
      if (!vendor) throw new NotFoundException('Vendor not found');
      if (vendor.status === VendorStatus.active) {
        throw new BadRequestException(
          'Cannot delete an active store. Please suspend it first.',
        );
      }
      if (vendor.status === VendorStatus.deleted) {
        throw new ConflictException('Vendor has already been deleted.');
      }

      const activeOrderCount = await tx.order.count({
        where: {
          vendorId: id,
          status: {
            in: [
              'pending',
              'confirmed',
              'processing',
              'packed',
              'shipped',
              'return_requested',
              'return_approved',
            ],
          },
        },
      });
      if (activeOrderCount > 0) {
        throw new BadRequestException(
          `Cannot delete vendor while ${activeOrderCount} in-flight order(s) remain open.`,
        );
      }

      const hasHistory =
        vendor._count.orders > 0 ||
        vendor._count.purchaseOrders > 0 ||
        vendor._count.stockTransfers > 0 ||
        vendor._count.stockMovements > 0;

      if (!hasHistory) {
        await tx.vendorMember.deleteMany({
          where: { vendorId: id },
        });
        await tx.vendor.delete({
          where: { id },
        });
        if (actorId) {
          await this.audit.log(tx, {
            actorId,
            action: 'vendor.deleted_by_admin',
            entityType: 'Vendor',
            entityId: id,
            before: {
              name: vendor.name,
              slug: vendor.slug,
              status: vendor.status,
              mode: 'hard',
            },
          });
        }
        return {
          success: true,
          message: 'Vendor has been permanently deleted.',
        };
      }

      await tx.vendor.update({
        where: { id },
        data: {
          status: VendorStatus.deleted,
          slug: `${vendor.slug}-deleted-${Date.now()}`,
        },
      });

      await tx.product.updateMany({
        where: {
          vendorId: id,
          status: { in: [ProductStatus.draft, ProductStatus.published] },
        },
        data: { status: ProductStatus.archived },
      });

      await tx.vendorMember.deleteMany({
        where: { vendorId: id },
      });

      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          vendorId: id,
          action: 'vendor.deleted_by_admin',
          entityType: 'Vendor',
          entityId: id,
          before: {
            name: vendor.name,
            slug: vendor.slug,
            status: vendor.status,
            mode: 'soft',
          },
          after: {
            status: VendorStatus.deleted,
          },
        });
      }

      return {
        success: true,
        message: 'Vendor has been soft-deleted successfully.',
      };
    });
  }

  async update(id: string, dto: UpdateVendorDto) {
    const vendor = await this.prisma.vendor.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundException('Vendor not found');

    return this.prisma.vendor.update({
      where: { id },
      data: dto,
    });
  }

  getRoles(vendorId: string, query?: PaginationQueryDto) {
    return this.vendorMembers.listRoles(vendorId, query);
  }

  getMembers(vendorId: string, query: PaginationQueryDto = {}) {
    return this.vendorMembers.listMembers(vendorId, query);
  }

  addMember(
    vendorId: string,
    dto: AddVendorMemberDto,
    actorId?: string,
    actorContext?: VendorContext,
  ) {
    return this.vendorMembers.addMember(vendorId, dto, actorId, actorContext);
  }

  updateMember(
    vendorId: string,
    memberId: string,
    dto: UpdateVendorMemberDto,
    actorId?: string,
    actorContext?: VendorContext,
  ) {
    return this.vendorMembers.updateMemberRole(
      vendorId,
      memberId,
      dto,
      actorId,
      actorContext,
    );
  }

  removeMember(
    vendorId: string,
    memberId: string,
    actorId?: string,
    actorContext?: VendorContext,
  ) {
    return this.vendorMembers.removeMember(
      vendorId,
      memberId,
      actorId,
      actorContext,
    );
  }
}
