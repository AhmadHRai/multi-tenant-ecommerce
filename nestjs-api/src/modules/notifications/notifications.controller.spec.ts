import { Test, TestingModule } from '@nestjs/testing';
import { DevicePlatform, PlatformRole, UserStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe('NotificationsController', () => {
  let controller: NotificationsController;
  let notificationsServiceMock: {
    findAllForUser: jest.Mock;
    getUnreadCount: jest.Mock;
    markAllAsRead: jest.Mock;
    markAsRead: jest.Mock;
    registerDevice: jest.Mock;
    unregisterDevice: jest.Mock;
  };

  const mockUser: AuthenticatedUser = {
    id: 'user-1',
    sub: 'user-1',
    email: 'buyer@example.com',
    name: 'Buyer',
    role: PlatformRole.buyer,
    platformRole: PlatformRole.buyer,
    status: UserStatus.active,
  };

  beforeEach(async () => {
    notificationsServiceMock = {
      findAllForUser: jest.fn(),
      getUnreadCount: jest.fn(),
      markAllAsRead: jest.fn(),
      markAsRead: jest.fn(),
      registerDevice: jest.fn(),
      unregisterDevice: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: notificationsServiceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  it('delegates PATCH all/read to markAllAsRead', async () => {
    notificationsServiceMock.markAllAsRead.mockResolvedValue({ count: 3 });

    const res = await controller.markAllAsRead(mockUser);

    expect(notificationsServiceMock.markAllAsRead).toHaveBeenCalledWith(
      'user-1',
    );
    expect(res).toEqual({ count: 3 });
  });

  it('delegates PATCH :id/read with a notification id to markAsRead', async () => {
    notificationsServiceMock.markAsRead.mockResolvedValue({ count: 1 });

    const res = await controller.markAsRead(mockUser, 'notif-42');

    expect(notificationsServiceMock.markAsRead).toHaveBeenCalledWith(
      'user-1',
      'notif-42',
    );
    expect(res).toEqual({ count: 1 });
  });

  it('delegates PATCH :id/read with id="all" to markAllAsRead', async () => {
    notificationsServiceMock.markAllAsRead.mockResolvedValue({ count: 5 });

    const res = await controller.markAsRead(mockUser, 'all');

    expect(notificationsServiceMock.markAllAsRead).toHaveBeenCalledWith(
      'user-1',
    );
    expect(notificationsServiceMock.markAsRead).not.toHaveBeenCalled();
    expect(res).toEqual({ count: 5 });
  });

  it('delegates POST devices to registerDevice', async () => {
    const dto = {
      token: 'apns-token-1',
      platform: DevicePlatform.ios,
      deviceName: 'iPhone 16',
    };
    notificationsServiceMock.registerDevice.mockResolvedValue({
      id: 'dev-1',
      ...dto,
    });

    const res = await controller.registerDevice(mockUser, dto);

    expect(notificationsServiceMock.registerDevice).toHaveBeenCalledWith(
      'user-1',
      dto,
    );
    expect(res).toEqual({ id: 'dev-1', ...dto });
  });

  it('delegates device unregistration by body and by param', async () => {
    notificationsServiceMock.unregisterDevice.mockResolvedValue({
      success: true,
      deactivated: 1,
    });

    await controller.unregisterDeviceByBody(mockUser, { token: 'tok-body' });
    expect(notificationsServiceMock.unregisterDevice).toHaveBeenCalledWith(
      'user-1',
      'tok-body',
    );

    await controller.unregisterDeviceByParam(mockUser, 'tok-param');
    expect(notificationsServiceMock.unregisterDevice).toHaveBeenCalledWith(
      'user-1',
      'tok-param',
    );
  });
});
