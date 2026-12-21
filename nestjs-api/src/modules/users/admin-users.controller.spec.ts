import { Test } from '@nestjs/testing';
import { PlatformRole, UserStatus } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import { AdminUsersController } from './admin-users.controller';
import { AdminUserDto } from './dto/admin-users.dto';
import { UsersService } from './users.service';

describe('AdminUsersController delegation', () => {
  const actor = {
    id: 'admin-1',
    sub: 'admin-1',
    email: 'admin@example.local',
    name: 'Admin',
    platformRole: PlatformRole.platform_admin,
    role: PlatformRole.platform_admin,
    status: UserStatus.active,
  };

  const sampleUser: AdminUserDto = {
    id: 'u-1',
    email: 'u1@example.local',
    name: 'User One',
    phone: null,
    platformRole: PlatformRole.buyer,
    status: UserStatus.active,
    suspensionReason: null,
    suspendedAt: null,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  async function setupController(
    overrides: Partial<Record<keyof UsersService, jest.Mock>> = {},
  ) {
    const usersServiceMock: Partial<Record<keyof UsersService, jest.Mock>> = {
      findAll: jest.fn().mockResolvedValue({
        data: [sampleUser],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      }),
      findOneAdmin: jest.fn().mockResolvedValue(sampleUser),
      createByAdmin: jest.fn().mockResolvedValue(sampleUser),
      updateByAdmin: jest.fn().mockResolvedValue(sampleUser),
      updatePasswordByAdmin: jest.fn().mockResolvedValue(sampleUser),
      deleteByAdmin: jest.fn().mockResolvedValue({
        success: true,
        message: 'User deleted successfully.',
      }),
      ...overrides,
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AdminUsersController],
      providers: [{ provide: UsersService, useValue: usersServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlatformRolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    return {
      controller: moduleRef.get(AdminUsersController),
      usersServiceMock,
    };
  }

  it('delegates findAll and findOne to UsersService', async () => {
    const { controller, usersServiceMock } = await setupController();

    await controller.findAll({ page: 2, limit: 10, search: 'alice' });
    expect(usersServiceMock.findAll).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      search: 'alice',
    });

    await controller.findOne('u-1');
    expect(usersServiceMock.findOneAdmin).toHaveBeenCalledWith('u-1');
  });

  it('delegates create, update, updatePassword, and delete with actor.id', async () => {
    const { controller, usersServiceMock } = await setupController();

    await controller.create(actor, {
      email: 'new@example.local',
      name: 'New User',
      password: 'Password123!',
      platformRole: PlatformRole.buyer,
    });
    expect(usersServiceMock.createByAdmin).toHaveBeenCalledWith('admin-1', {
      email: 'new@example.local',
      name: 'New User',
      password: 'Password123!',
      platformRole: PlatformRole.buyer,
    });

    await controller.update(actor, 'u-1', { name: 'Updated Name' });
    expect(usersServiceMock.updateByAdmin).toHaveBeenCalledWith(
      'admin-1',
      'u-1',
      { name: 'Updated Name' },
    );

    await controller.updatePassword(actor, 'u-1', {
      password: 'NewAdminPassword123!',
    });
    expect(usersServiceMock.updatePasswordByAdmin).toHaveBeenCalledWith(
      'admin-1',
      'u-1',
      'NewAdminPassword123!',
    );

    await controller.delete(actor, 'u-1');
    expect(usersServiceMock.deleteByAdmin).toHaveBeenCalledWith(
      'admin-1',
      'u-1',
    );
  });
});
