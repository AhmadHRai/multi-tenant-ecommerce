import { Test, TestingModule } from '@nestjs/testing';
import { DevicePlatform } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prismaMock: {
    notification: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      updateMany: jest.Mock;
    };
    deviceToken: {
      upsert: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      notification: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
      },
      deviceToken: {
        upsert: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  it('marks a single notification as read scoped to userId', async () => {
    prismaMock.notification.updateMany.mockResolvedValue({ count: 1 });

    const res = await service.markAsRead('user-1', 'notif-1');

    expect(res).toEqual({ count: 1 });
    expect(prismaMock.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'notif-1', userId: 'user-1' },
      data: { readAt: expect.any(Date) as Date },
    });
  });

  it('marks all unread notifications as read for userId', async () => {
    prismaMock.notification.updateMany.mockResolvedValue({ count: 4 });

    const res = await service.markAllAsRead('user-1');

    expect(res).toEqual({ count: 4 });
    expect(prismaMock.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', readAt: null },
      data: { readAt: expect.any(Date) as Date },
    });
  });

  it('registers or refreshes a device token via upsert', async () => {
    const saved = {
      id: 'dev-1',
      userId: 'user-1',
      token: 'fcm-token-123',
      platform: DevicePlatform.android,
      deviceName: 'Pixel 9',
      appVersion: '1.2.0',
      isActive: true,
    };
    prismaMock.deviceToken.upsert.mockResolvedValue(saved);

    const res = await service.registerDevice('user-1', {
      token: 'fcm-token-123',
      platform: DevicePlatform.android,
      deviceName: 'Pixel 9',
      appVersion: '1.2.0',
    });

    expect(res).toEqual(saved);
    expect(prismaMock.deviceToken.upsert).toHaveBeenCalledWith({
      where: { token: 'fcm-token-123' },
      update: {
        userId: 'user-1',
        platform: DevicePlatform.android,
        deviceName: 'Pixel 9',
        appVersion: '1.2.0',
        isActive: true,
        lastSeenAt: expect.any(Date) as Date,
      },
      create: {
        userId: 'user-1',
        token: 'fcm-token-123',
        platform: DevicePlatform.android,
        deviceName: 'Pixel 9',
        appVersion: '1.2.0',
        isActive: true,
        lastSeenAt: expect.any(Date) as Date,
      },
    });
  });

  it('unregisters a device token and matches both raw and URI-decoded forms', async () => {
    prismaMock.deviceToken.updateMany.mockResolvedValue({ count: 1 });

    const res = await service.unregisterDevice('user-1', 'tok%3Aabc%2F1');

    expect(res).toEqual({ success: true, deactivated: 1 });
    expect(prismaMock.deviceToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        token: { in: ['tok%3Aabc%2F1', 'tok:abc/1'] },
      },
      data: { isActive: false },
    });
  });

  it('unregisters a plain device token without duplicate candidates', async () => {
    prismaMock.deviceToken.updateMany.mockResolvedValue({ count: 1 });

    const res = await service.unregisterDevice('user-1', 'plain-token');

    expect(res).toEqual({ success: true, deactivated: 1 });
    expect(prismaMock.deviceToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        token: { in: ['plain-token'] },
      },
      data: { isActive: false },
    });
  });
});
