import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PlatformRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { UsersService } from './users.service';

interface MockTransactionContext {
  user?: {
    findUnique?: jest.Mock;
    update?: jest.Mock;
    create?: jest.Mock;
    delete?: jest.Mock;
  };
  vendorMember?: {
    findMany?: jest.Mock;
    deleteMany?: jest.Mock;
  };
  cart?: { deleteMany?: jest.Mock };
  wishlistItem?: { deleteMany?: jest.Mock };
  address?: { deleteMany?: jest.Mock };
  deviceToken?: { deleteMany?: jest.Mock; updateMany?: jest.Mock };
  passwordResetToken?: { deleteMany?: jest.Mock };
  refreshToken?: {
    updateMany?: jest.Mock;
  };
  order?: { findFirst?: jest.Mock };
  $queryRaw?: jest.Mock;
}

async function createUsersServiceWithTx(
  tx: MockTransactionContext,
  auditLogMock: jest.Mock = jest.fn().mockResolvedValue(undefined),
): Promise<UsersService> {
  const prismaMock = {
    withRetry: <T>(fn: () => Promise<T>) => fn(),
    $transaction: <T>(fn: (client: MockTransactionContext) => Promise<T>) =>
      fn(tx),
  };

  const moduleRef = await Test.createTestingModule({
    providers: [
      UsersService,
      { provide: PrismaService, useValue: prismaMock },
      { provide: AuditService, useValue: { log: auditLogMock } },
    ],
  }).compile();

  return moduleRef.get(UsersService);
}

describe('UsersService admin hardening', () => {
  it('rejects any modification to a deleted user with 409 Conflict', async () => {
    const updateMock = jest.fn();
    const service = await createUsersServiceWithTx({
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u-deleted',
          email: 'deleted_u@anonymized.local',
          name: 'Deleted User',
          platformRole: PlatformRole.buyer,
          status: UserStatus.deleted,
        }),
        update: updateMock,
      },
    });

    await expect(
      service.updateByAdmin('admin-1', 'u-deleted', {
        name: 'Attempt Rename',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.updateByAdmin('admin-1', 'u-deleted', {
        status: UserStatus.active,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('rejects setting status=deleted via updateByAdmin with 400 BadRequest', async () => {
    const updateMock = jest.fn();
    const service = await createUsersServiceWithTx({
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u-active',
          email: 'buyer@example.local',
          name: 'Buyer',
          platformRole: PlatformRole.buyer,
          status: UserStatus.active,
        }),
        update: updateMock,
      },
    });

    await expect(
      service.updateByAdmin('admin-1', 'u-active', {
        status: UserStatus.deleted,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('blocks self-suspension and self-demotion in updateByAdmin', async () => {
    const updateMock = jest.fn();
    const service = await createUsersServiceWithTx({
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'admin-1',
          email: 'admin@example.local',
          name: 'Admin',
          platformRole: PlatformRole.platform_admin,
          status: UserStatus.active,
        }),
        update: updateMock,
      },
    });

    await expect(
      service.updateByAdmin('admin-1', 'admin-1', {
        status: UserStatus.suspended,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateByAdmin('admin-1', 'admin-1', {
        platformRole: PlatformRole.buyer,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('revokes refresh tokens, deactivates device tokens, and saves suspensionReason on suspend', async () => {
    const refreshUpdateManyMock = jest.fn().mockResolvedValue({ count: 1 });
    const deviceUpdateManyMock = jest.fn().mockResolvedValue({ count: 1 });
    const now = new Date();
    const service = await createUsersServiceWithTx({
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u-1',
          email: 'u1@example.local',
          name: 'User One',
          phone: null,
          platformRole: PlatformRole.buyer,
          status: UserStatus.active,
          suspensionReason: null,
          suspendedAt: null,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        }),
        update: jest.fn().mockResolvedValue({
          id: 'u-1',
          email: 'u1@example.local',
          name: 'User One',
          phone: null,
          platformRole: PlatformRole.buyer,
          status: UserStatus.suspended,
          suspensionReason: 'Abusive behavior',
          suspendedAt: now,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        }),
      },
      vendorMember: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      refreshToken: { updateMany: refreshUpdateManyMock },
      deviceToken: { updateMany: deviceUpdateManyMock },
    });

    const result = await service.updateByAdmin('admin-1', 'u-1', {
      status: UserStatus.suspended,
      suspensionReason: 'Abusive behavior',
    });

    expect(result.status).toBe(UserStatus.suspended);
    expect(result.suspensionReason).toBe('Abusive behavior');
    expect(refreshUpdateManyMock).toHaveBeenCalledWith({
      where: { userId: 'u-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) as Date },
    });
    expect(deviceUpdateManyMock).toHaveBeenCalledWith({
      where: { userId: 'u-1', isActive: true },
      data: { isActive: false },
    });
  });

  it('revokes all active refresh tokens inside $transaction on updatePasswordByAdmin', async () => {
    const refreshUpdateManyMock = jest.fn().mockResolvedValue({ count: 2 });
    const auditLogMock = jest.fn().mockResolvedValue(undefined);
    const now = new Date();
    const updatedUser = {
      id: 'u-1',
      email: 'u1@example.local',
      name: 'User One',
      phone: null,
      platformRole: PlatformRole.buyer,
      status: UserStatus.active,
      suspensionReason: null,
      suspendedAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const service = await createUsersServiceWithTx(
      {
        user: {
          findUnique: jest.fn().mockResolvedValue(updatedUser),
          update: jest.fn().mockResolvedValue(updatedUser),
        },
        refreshToken: {
          updateMany: refreshUpdateManyMock,
        },
      },
      auditLogMock,
    );

    const res = await service.updatePasswordByAdmin(
      'admin-1',
      'u-1',
      'NewAdminPassword123!',
    );

    expect(res.id).toBe('u-1');
    const dateMatcher: unknown = expect.any(Date);
    expect(refreshUpdateManyMock).toHaveBeenCalledWith({
      where: { userId: 'u-1', revokedAt: null },
      data: { revokedAt: dateMatcher },
    });
    expect(auditLogMock).toHaveBeenCalled();
  });

  it('blocks self-deletion via deleteByAdmin with 400 BadRequest', async () => {
    const service = await createUsersServiceWithTx({});

    await expect(
      service.deleteByAdmin('admin-1', 'admin-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks deleting the last active platform admin via deleteByAdmin with 409 Conflict', async () => {
    const updateMock = jest.fn();
    const service = await createUsersServiceWithTx({
      user: { update: updateMock },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          {
            id: 'admin-1',
            email: 'admin@example.local',
            passwordHash: 'hash',
            platformRole: PlatformRole.platform_admin,
            status: UserStatus.active,
          },
        ])
        .mockResolvedValueOnce([{ id: 'admin-1' }]),
    });

    await expect(
      service.deleteByAdmin('admin-2', 'admin-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('soft-deletes and anonymizes user via deleteByAdmin while preserving historical rows', async () => {
    const updateMock = jest.fn().mockResolvedValue({});
    const auditLogMock = jest.fn().mockResolvedValue(undefined);
    const service = await createUsersServiceWithTx(
      {
        user: { update: updateMock },
        vendorMember: {
          findMany: jest.fn().mockResolvedValue([]),
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        order: { findFirst: jest.fn().mockResolvedValue(null) },
        cart: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
        wishlistItem: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
        address: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
        deviceToken: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
        passwordResetToken: {
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        refreshToken: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        $queryRaw: jest.fn().mockResolvedValueOnce([
          {
            id: 'u-1',
            email: 'buyer@example.local',
            passwordHash: 'hash',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        ]),
      },
      auditLogMock,
    );

    const res = await service.deleteByAdmin('admin-1', 'u-1');
    expect(res.success).toBe(true);
    const expectedUpdateData: unknown = expect.objectContaining({
      status: UserStatus.deleted,
      email: 'deleted_u-1@anonymized.local',
      name: 'Deleted User',
      phone: null,
      passwordHash: null,
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'u-1' },
      data: expectedUpdateData,
    });
    const expectedAuditPayload: unknown = expect.objectContaining({
      actorId: 'admin-1',
      action: 'user.deleted_by_admin',
      entityId: 'u-1',
    });
    expect(auditLogMock).toHaveBeenCalledWith(
      expect.anything(),
      expectedAuditPayload,
    );
  });
});
