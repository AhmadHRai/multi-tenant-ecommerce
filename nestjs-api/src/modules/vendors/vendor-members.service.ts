import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserStatus, VendorMemberStatus } from '@prisma/client';
import { VendorContext } from '../../common/decorators/current-user.decorator';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import {
  PrismaDbClient,
  PrismaService,
} from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AddVendorMemberDto,
  UpdateVendorMemberDto,
} from './dto/add-vendor-member.dto';

@Injectable()
export class VendorMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  assertCanAssignRole(
    actorContext: VendorContext | undefined,
    targetRole: { slug: string; permissions: string[] },
  ): void {
    if (!actorContext) {
      throw new ForbiddenException('Missing vendor membership context');
    }
    if (actorContext.permissions.includes('*')) return;

    if (targetRole.slug === 'owner' || targetRole.permissions.includes('*')) {
      throw new ForbiddenException(
        'Only store owners can assign the owner role',
      );
    }

    const escalated = targetRole.permissions.filter(
      (perm) => !actorContext.permissions.includes(perm),
    );
    if (escalated.length > 0) {
      throw new ForbiddenException(
        `Cannot assign role with permissions you do not hold: ${escalated.join(', ')}`,
      );
    }
  }

  assertCanModifyMember(
    actorContext: VendorContext | undefined,
    targetMemberRole: { slug: string; permissions: string[] },
  ): void {
    if (!actorContext) {
      throw new ForbiddenException('Missing vendor membership context');
    }
    if (actorContext.permissions.includes('*')) return;

    if (
      targetMemberRole.slug === 'owner' ||
      targetMemberRole.permissions.includes('*')
    ) {
      throw new ForbiddenException(
        'Only store owners can modify or remove an owner membership',
      );
    }
  }

  private async lockAndFindMember(
    tx: PrismaDbClient,
    vendorId: string,
    memberId: string,
    actorContext: VendorContext | undefined,
  ) {
    // Lock all vendor members in deterministic id ASC order to prevent concurrent last-owner demotion
    await tx.$queryRaw`
      SELECT id FROM "VendorMember"
      WHERE "vendorId" = ${vendorId}
      ORDER BY id ASC
      FOR UPDATE
    `;

    const member = await tx.vendorMember.findUnique({
      where: { id: memberId },
      include: { role: true },
    });
    if (!member || member.vendorId !== vendorId) {
      throw new NotFoundException('Vendor member not found');
    }

    this.assertCanModifyMember(actorContext, member.role);
    return member;
  }

  private countActiveOwners(
    tx: PrismaDbClient,
    vendorId: string,
  ): Promise<number> {
    return tx.vendorMember.count({
      where: {
        vendorId,
        status: VendorMemberStatus.active,
        role: { slug: 'owner' },
        user: { status: UserStatus.active },
      },
    });
  }

  async listRoles(vendorId: string, query?: PaginationQueryDto) {
    const { page, limit, skip } = resolvePagination(query);
    const where = {
      OR: [{ vendorId: null, isSystem: true }, { vendorId }],
    };

    const [items, total] = await Promise.all([
      this.prisma.vendorRole.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.vendorRole.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async listMembers(vendorId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { vendorId };

    const [items, total] = await Promise.all([
      this.prisma.vendorMember.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, email: true, name: true, status: true },
          },
          role: {
            select: {
              id: true,
              slug: true,
              name: true,
              permissions: true,
              isSystem: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.vendorMember.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async addMember(
    vendorId: string,
    dto: AddVendorMemberDto,
    actorId?: string,
    actorContext?: VendorContext,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) throw new NotFoundException('User with this email not found');
    if (user.status !== UserStatus.active) {
      throw new BadRequestException(
        'Cannot add a suspended or deleted user to a vendor',
      );
    }

    const existingMember = await this.prisma.vendorMember.findUnique({
      where: {
        userId_vendorId: { userId: user.id, vendorId },
      },
    });
    if (existingMember) {
      throw new ConflictException('User is already a member of this vendor');
    }

    const targetRole = dto.roleId
      ? await this.prisma.vendorRole.findFirst({
          where: {
            id: dto.roleId,
            OR: [{ vendorId: null, isSystem: true }, { vendorId }],
          },
        })
      : await this.prisma.vendorRole.findFirst({
          where: {
            slug: dto.roleSlug ?? 'support_agent',
            OR: [{ vendorId: null, isSystem: true }, { vendorId }],
          },
        });

    if (!targetRole) {
      throw new BadRequestException('Invalid role for this vendor');
    }

    this.assertCanAssignRole(actorContext, targetRole);

    return this.prisma.$transaction(async (tx) => {
      const member = await tx.vendorMember.create({
        data: {
          userId: user.id,
          vendorId,
          roleId: targetRole.id,
          status: VendorMemberStatus.active,
        },
        include: {
          user: { select: { id: true, email: true, name: true } },
          role: true,
        },
      });

      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'member.added',
          entityType: 'VendorMember',
          entityId: member.id,
          after: {
            userId: user.id,
            email: user.email,
            roleSlug: member.role.slug,
          },
        });
      }

      return member;
    });
  }

  async updateMemberRole(
    vendorId: string,
    memberId: string,
    dto: UpdateVendorMemberDto,
    actorId?: string,
    actorContext?: VendorContext,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const member = await this.lockAndFindMember(
          tx,
          vendorId,
          memberId,
          actorContext,
        );

        if (dto.roleId) {
          const targetRole = await tx.vendorRole.findFirst({
            where: {
              id: dto.roleId,
              OR: [{ vendorId: null, isSystem: true }, { vendorId }],
            },
          });
          if (!targetRole) {
            throw new BadRequestException('Invalid roleId for this vendor');
          }
          this.assertCanAssignRole(actorContext, targetRole);
        }

        const isDemotingOrSuspendingOwner =
          member.role.slug === 'owner' &&
          member.status === VendorMemberStatus.active &&
          ((dto.roleId !== undefined && dto.roleId !== member.roleId) ||
            (dto.status !== undefined &&
              dto.status !== VendorMemberStatus.active));

        if (isDemotingOrSuspendingOwner) {
          const activeOwnerCount = await this.countActiveOwners(tx, vendorId);
          if (activeOwnerCount <= 1) {
            throw new BadRequestException(
              'Cannot demote or suspend the last active owner',
            );
          }
        }

        const updated = await tx.vendorMember.update({
          where: { id: memberId },
          data: {
            roleId: dto.roleId ?? member.roleId,
            status: dto.status ?? member.status,
          },
          include: {
            user: { select: { id: true, email: true, name: true } },
            role: true,
          },
        });

        if (actorId) {
          await this.audit.log(tx, {
            actorId,
            vendorId,
            action: 'member.updated',
            entityType: 'VendorMember',
            entityId: memberId,
            before: { roleId: member.roleId, status: member.status },
            after: { roleId: updated.roleId, status: updated.status },
          });
        }

        return updated;
      }),
    );
  }

  async removeMember(
    vendorId: string,
    memberId: string,
    actorId?: string,
    actorContext?: VendorContext,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const member = await this.lockAndFindMember(
          tx,
          vendorId,
          memberId,
          actorContext,
        );

        if (
          member.role.slug === 'owner' &&
          member.status === VendorMemberStatus.active
        ) {
          const ownerCount = await this.countActiveOwners(tx, vendorId);
          if (ownerCount <= 1) {
            throw new BadRequestException(
              'Cannot remove the last active owner',
            );
          }
        }

        const deleted = await tx.vendorMember.delete({
          where: { id: memberId },
        });

        if (actorId) {
          await this.audit.log(tx, {
            actorId,
            vendorId,
            action: 'member.removed',
            entityType: 'VendorMember',
            entityId: memberId,
            before: { userId: member.userId, roleSlug: member.role.slug },
          });
        }

        return deleted;
      }),
    );
  }
}
