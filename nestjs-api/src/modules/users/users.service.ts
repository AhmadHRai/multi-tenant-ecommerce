import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  OrderStatus,
  PlatformRole,
  Prisma,
  User,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import {
  buildPaginatedResponse,
  PaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import { hashOpaqueToken } from '../../common/utils/token-crypto';
import { AuditService } from '../audit/audit.service';
import {
  AdminCreateUserDto,
  AdminUpdateUserDto,
  AdminUserDto,
  AdminUsersQueryDto,
} from './dto/admin-users.dto';
import { ChangePasswordDto, UpdateMeDto, UserMeDto } from './dto/me.dto';

interface LockedUserRow {
  id: string;
  email: string;
  passwordHash: string | null;
  platformRole: PlatformRole;
  status: UserStatus;
}

const IN_FLIGHT_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.pending,
  OrderStatus.confirmed,
  OrderStatus.processing,
  OrderStatus.packed,
  OrderStatus.shipped,
  OrderStatus.return_requested,
  OrderStatus.return_approved,
];

const USER_ME_SELECT = {
  id: true,
  email: true,
  name: true,
  phone: true,
  platformRole: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export function sanitizeUser(user: User): AdminUserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    platformRole: user.platformRole,
    status: user.status,
    suspensionReason: user.suspensionReason ?? null,
    suspendedAt: user.suspendedAt ?? null,
    deletedAt: user.deletedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function assertNotLastActiveAdmin(
  tx: PrismaTransactionClient,
  createError: () => Error,
): Promise<void> {
  const activeAdmins = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User"
    WHERE "platformRole" = 'platform_admin' AND status = 'active'
    ORDER BY id ASC
    FOR UPDATE
  `;
  if (activeAdmins.length <= 1) {
    throw createError();
  }
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    return this.prisma.user.findUnique({ where: { email: normalized } });
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return this.prisma.user.create({
      data: {
        ...data,
        email: data.email.trim().toLowerCase(),
      },
    });
  }

  async findAll(
    query: AdminUsersQueryDto = {},
  ): Promise<PaginatedResponse<AdminUserDto>> {
    const { page, limit, skip } = resolvePagination(query);
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.platformRole) {
      where.platformRole = query.platformRole;
    }
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return buildPaginatedResponse(items.map(sanitizeUser), total, page, limit);
  }

  async findOneAdmin(id: string): Promise<AdminUserDto> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return sanitizeUser(user);
  }

  async createByAdmin(
    actorId: string,
    data: AdminCreateUserDto,
  ): Promise<AdminUserDto> {
    const existing = await this.findByEmail(data.email);
    if (existing) {
      throw new BadRequestException('Email already in use');
    }

    const hash = await argon2.hash(data.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: data.email.trim().toLowerCase(),
          name: data.name,
          passwordHash: hash,
          platformRole: data.platformRole ?? PlatformRole.buyer,
        },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'user.created',
        entityType: 'User',
        entityId: created.id,
        after: {
          email: created.email,
          platformRole: created.platformRole,
          status: created.status,
        },
      });
      return created;
    });

    return sanitizeUser(user);
  }

  async updateByAdmin(
    actorId: string,
    id: string,
    data: AdminUpdateUserDto,
  ): Promise<AdminUserDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) {
        throw new NotFoundException('User not found');
      }

      if (target.status === UserStatus.deleted) {
        throw new ConflictException('Cannot modify a deleted user account');
      }

      if (data.status === UserStatus.deleted) {
        throw new BadRequestException(
          'Cannot set user status to deleted via admin update',
        );
      }

      if (actorId === id) {
        if (data.status !== undefined && data.status !== UserStatus.active) {
          throw new BadRequestException('Cannot suspend your own account');
        }
        if (
          data.platformRole !== undefined &&
          data.platformRole !== target.platformRole
        ) {
          throw new BadRequestException('Cannot change your own platform role');
        }
      }

      if (data.email && data.email !== target.email) {
        const existing = await tx.user.findUnique({
          where: { email: data.email },
        });
        if (existing) {
          throw new BadRequestException('Email already in use');
        }
      }

      const isDemotingOrSuspendingAdmin =
        target.platformRole === PlatformRole.platform_admin &&
        target.status === UserStatus.active &&
        ((data.platformRole !== undefined &&
          data.platformRole !== PlatformRole.platform_admin) ||
          (data.status !== undefined && data.status !== UserStatus.active));

      if (isDemotingOrSuspendingAdmin) {
        await assertNotLastActiveAdmin(
          tx,
          () =>
            new BadRequestException(
              'Cannot demote or suspend the last active platform admin',
            ),
        );
      }

      const isSuspending =
        data.status === UserStatus.suspended &&
        target.status !== UserStatus.suspended;
      const isReactivating =
        data.status === UserStatus.active &&
        target.status !== UserStatus.active;

      if (isSuspending) {
        await this.assertNotSoleActiveVendorOwner(
          tx,
          id,
          'Cannot suspend the sole active owner of an active or pending vendor. Suspend or transfer the vendor first.',
        );
      }

      const now = new Date();
      const trimmedReason = data.suspensionReason?.trim() || null;

      const updateData: Prisma.UserUpdateInput = {
        name: data.name,
        email: data.email,
        platformRole: data.platformRole,
        status: data.status,
      };

      if (data.status === UserStatus.suspended) {
        updateData.suspensionReason = trimmedReason;
        if (isSuspending) {
          updateData.suspendedAt = now;
          updateData.suspendedBy = { connect: { id: actorId } };
        }
      } else if (isReactivating) {
        updateData.suspensionReason = null;
        updateData.suspendedAt = null;
        updateData.suspendedBy = { disconnect: true };
      }

      const saved = await tx.user.update({
        where: { id },
        data: updateData,
      });

      if (isSuspending) {
        await Promise.all([
          tx.refreshToken.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: now },
          }),
          tx.deviceToken.updateMany({
            where: { userId: id, isActive: true },
            data: { isActive: false },
          }),
        ]);
      }

      await this.audit.log(tx, {
        actorId,
        action: 'user.updated',
        entityType: 'User',
        entityId: id,
        before: {
          email: target.email,
          platformRole: target.platformRole,
          status: target.status,
          suspensionReason: target.suspensionReason,
        },
        after: {
          email: saved.email,
          platformRole: saved.platformRole,
          status: saved.status,
          suspensionReason: saved.suspensionReason,
        },
      });

      return saved;
    });

    return sanitizeUser(updated);
  }

  async updatePasswordByAdmin(
    actorId: string,
    id: string,
    password: string,
  ): Promise<AdminUserDto> {
    const passwordHash = await argon2.hash(password);
    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) {
        throw new NotFoundException('User not found');
      }
      if (target.status === UserStatus.deleted) {
        throw new BadRequestException(
          'Cannot set password for a deleted user account',
        );
      }
      const saved = await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'user.password_reset',
        entityType: 'User',
        entityId: id,
      });
      return saved;
    });
    return sanitizeUser(updated);
  }

  async deleteByAdmin(
    actorId: string,
    id: string,
  ): Promise<{ success: boolean; message: string }> {
    if (actorId === id) {
      throw new BadRequestException('Cannot delete your own account');
    }

    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const target = await this.lockUserRow(tx, id);
        if (!target) {
          throw new NotFoundException('User not found');
        }
        if (target.status === UserStatus.deleted) {
          throw new ConflictException('Account is already deleted');
        }

        await this.assertDeletionAllowed(tx, target);
        await this.anonymizeUserAccount(
          tx,
          target,
          actorId,
          'user.deleted_by_admin',
        );

        return {
          success: true,
          message: 'User soft-deleted and personal data anonymized.',
        };
      }),
    );
  }

  async getMe(userId: string): Promise<UserMeDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_ME_SELECT,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateMe(userId: string, dto: UpdateMeDto): Promise<UserMeDto> {
    if (dto.name === undefined && dto.phone === undefined) {
      return this.getMe(userId);
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined
          ? { phone: dto.phone === null ? null : dto.phone.trim() || null }
          : {}),
      },
      select: USER_ME_SELECT,
    });
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ success: boolean; message: string }> {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must differ from current password',
      );
    }

    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, status: true },
    });
    if (!currentUser || !currentUser.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(
      currentUser.passwordHash,
      dto.currentPassword,
    );
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const nextHash = await argon2.hash(dto.newPassword);
    const keepTokenHash = dto.currentRefreshToken
      ? hashOpaqueToken(dto.currentRefreshToken)
      : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash: nextHash,
          ...(!keepTokenHash ? { tokenVersion: { increment: 1 } } : {}),
        },
      });

      await tx.refreshToken.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(keepTokenHash ? { tokenHash: { not: keepTokenHash } } : {}),
        },
        data: { revokedAt: new Date() },
      });

      await this.audit.log(tx, {
        actorId: userId,
        action: 'user.password_changed',
        entityType: 'User',
        entityId: userId,
      });
    });

    return { success: true, message: 'Password updated successfully.' };
  }

  async deleteSelf(
    userId: string,
    password: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const target = await this.verifySelfDeletionCredentials(
          tx,
          userId,
          password,
        );
        await this.assertDeletionAllowed(tx, target);
        await this.anonymizeUserAccount(
          tx,
          target,
          userId,
          'user.self_deleted',
        );

        return {
          success: true,
          message: 'Account deleted and personal data anonymized.',
        };
      }),
    );
  }

  private async lockUserRow(
    tx: PrismaTransactionClient,
    userId: string,
  ): Promise<LockedUserRow | undefined> {
    const lockedUsers = await tx.$queryRaw<LockedUserRow[]>`
      SELECT id, email, "passwordHash", "platformRole", status
      FROM "User"
      WHERE id = ${userId}
      FOR UPDATE
    `;
    return lockedUsers[0];
  }

  private async verifySelfDeletionCredentials(
    tx: PrismaTransactionClient,
    userId: string,
    password: string,
  ): Promise<LockedUserRow> {
    const target = await this.lockUserRow(tx, userId);
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (target.status === UserStatus.deleted || !target.passwordHash) {
      throw new ConflictException('Account is already deleted');
    }

    const passwordMatches = await argon2.verify(target.passwordHash, password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid password');
    }

    return target;
  }

  private async assertNotSoleActiveVendorOwner(
    tx: PrismaTransactionClient,
    userId: string,
    errorMessage: string,
  ): Promise<void> {
    const ownerMemberships = await tx.vendorMember.findMany({
      where: {
        userId,
        status: VendorMemberStatus.active,
        role: { slug: 'owner' },
        vendor: {
          status: { in: [VendorStatus.active, VendorStatus.pending] },
        },
      },
      select: { vendorId: true },
      orderBy: { vendorId: 'asc' },
    });

    for (const membership of ownerMemberships) {
      const lockedOwners = await tx.$queryRaw<{ id: string }[]>`
        SELECT vm.id
        FROM "VendorMember" vm
        INNER JOIN "VendorRole" vr ON vr.id = vm."roleId"
        INNER JOIN "User" u ON u.id = vm."userId"
        WHERE vm."vendorId" = ${membership.vendorId}
          AND vm.status = 'active'
          AND vr.slug = 'owner'
          AND u.status = 'active'
        ORDER BY vm.id ASC
        FOR UPDATE
      `;
      if (lockedOwners.length <= 1) {
        throw new ConflictException(errorMessage);
      }
    }
  }

  private async assertDeletionAllowed(
    tx: PrismaTransactionClient,
    target: LockedUserRow,
  ): Promise<void> {
    if (
      target.platformRole === PlatformRole.platform_admin &&
      target.status === UserStatus.active
    ) {
      await assertNotLastActiveAdmin(
        tx,
        () =>
          new ConflictException('Cannot delete the last active platform admin'),
      );
    }

    await this.assertNotSoleActiveVendorOwner(
      tx,
      target.id,
      'Cannot delete account while sole active owner of an active or pending vendor',
    );

    const openOrder = await tx.order.findFirst({
      where: {
        userId: target.id,
        status: { in: IN_FLIGHT_ORDER_STATUSES },
      },
      select: { id: true, status: true },
    });
    if (openOrder) {
      throw new ConflictException(
        'Cannot delete account with open in-flight orders',
      );
    }
  }

  private async anonymizeUserAccount(
    tx: PrismaTransactionClient,
    target: LockedUserRow,
    auditActorId: string,
    auditAction: string,
  ): Promise<void> {
    const now = new Date();
    const userId = target.id;

    await Promise.all([
      tx.vendorMember.deleteMany({ where: { userId } }),
      tx.cart.deleteMany({ where: { userId } }),
      tx.wishlistItem.deleteMany({ where: { userId } }),
      tx.address.deleteMany({ where: { userId } }),
      tx.deviceToken.deleteMany({ where: { userId } }),
      tx.passwordResetToken.deleteMany({ where: { userId } }),
      tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await tx.user.update({
      where: { id: userId },
      data: {
        status: UserStatus.deleted,
        deletedAt: now,
        email: `deleted_${userId}@anonymized.local`,
        name: 'Deleted User',
        phone: null,
        passwordHash: null,
        suspensionReason: null,
        suspendedAt: null,
        suspendedById: null,
      },
    });

    await this.audit.log(tx, {
      actorId: auditActorId,
      action: auditAction,
      entityType: 'User',
      entityId: userId,
      before: {
        email: target.email,
        status: target.status,
        platformRole: target.platformRole,
      },
      after: {
        status: UserStatus.deleted,
        deletedAt: now.toISOString(),
      },
    });
  }
}
