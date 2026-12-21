import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RegisterDeviceDto } from './dto/device-token.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    userId: string;
    type: NotificationType;
    message: string;
    link?: string;
  }) {
    return this.prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        message: data.message,
        link: data.link,
      },
    });
  }

  async findAllForUser(userId: string, query: PaginationQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);

    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({
      where: { userId, readAt: null },
    });
  }

  async markAsRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async registerDevice(userId: string, dto: RegisterDeviceDto) {
    const now = new Date();
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      update: {
        userId,
        platform: dto.platform,
        deviceName: dto.deviceName ?? null,
        appVersion: dto.appVersion ?? null,
        isActive: true,
        lastSeenAt: now,
      },
      create: {
        userId,
        token: dto.token,
        platform: dto.platform,
        deviceName: dto.deviceName ?? null,
        appVersion: dto.appVersion ?? null,
        isActive: true,
        lastSeenAt: now,
      },
    });
  }

  async unregisterDevice(userId: string, rawToken: string) {
    let decodedToken = rawToken;
    try {
      decodedToken = decodeURIComponent(rawToken);
    } catch {
      decodedToken = rawToken;
    }

    const candidates =
      decodedToken === rawToken ? [rawToken] : [rawToken, decodedToken];

    const updated = await this.prisma.deviceToken.updateMany({
      where: {
        userId,
        token: { in: candidates },
      },
      data: { isActive: false },
    });

    return { success: true, deactivated: updated.count };
  }
}
