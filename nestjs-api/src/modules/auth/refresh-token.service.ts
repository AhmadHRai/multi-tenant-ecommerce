import { Injectable, NotFoundException } from '@nestjs/common';
import { DevicePlatform, PlatformRole, UserStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { getAuthEnv } from '../../common/config/env.schema';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../../common/utils/token-crypto';

export interface SessionMetadata {
  deviceName?: string;
  platform?: DevicePlatform;
  appVersion?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface RefreshSessionUser {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  status: UserStatus;
  tokenVersion?: number;
}

interface LockedRefreshTokenRow {
  id: string;
  userId: string;
  familyId: string;
  deviceName: string | null;
  platform: DevicePlatform | null;
  appVersion: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedById: string | null;
}

export type RefreshRotationOutcome =
  | { kind: 'invalid' }
  | { kind: 'expired' }
  | { kind: 'deleted' }
  | { kind: 'suspended' }
  | { kind: 'grace_conflict' }
  | { kind: 'reuse_detected' }
  | { kind: 'rotated'; user: RefreshSessionUser; refresh_token: string };

const ROTATION_GRACE_WINDOW_MS = 10_000;
const MAX_CLOCK_SKEW_MS = 5_000;

function getRefreshExpiryDate(now = new Date()): Date {
  const days = getAuthEnv().refreshExpiresDays;
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

@Injectable()
export class RefreshTokenService {
  constructor(private readonly prisma: PrismaService) {}

  async createSession(userId: string, meta: SessionMetadata): Promise<string> {
    const rawToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawToken);
    const now = new Date();
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId: randomUUID(),
        tokenHash,
        deviceName: meta.deviceName ?? null,
        platform: meta.platform ?? null,
        appVersion: meta.appVersion ?? null,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
        expiresAt: getRefreshExpiryDate(now),
      },
    });
    return rawToken;
  }

  private async rotateInTx(
    tx: PrismaTransactionClient,
    tokenHash: string,
    meta: SessionMetadata,
  ): Promise<RefreshRotationOutcome> {
    const rows = await tx.$queryRaw<LockedRefreshTokenRow[]>`
      SELECT id, "userId", "familyId", "deviceName", platform, "appVersion",
             "ipAddress", "userAgent", "expiresAt", "revokedAt", "replacedById"
      FROM "RefreshToken"
      WHERE "tokenHash" = ${tokenHash}
      FOR UPDATE
    `;
    const current = rows[0];
    if (!current) {
      return { kind: 'invalid' };
    }

    // Capture wall-clock time inside the transaction after acquiring FOR UPDATE
    // so serialized concurrent refresh calls compare against the true post-lock time.
    const now = new Date();

    const user = await tx.user.findUnique({
      where: { id: current.userId },
      select: {
        id: true,
        email: true,
        name: true,
        platformRole: true,
        status: true,
      },
    });

    if (!user) {
      return { kind: 'invalid' };
    }

    if (user.status === UserStatus.deleted) {
      return { kind: 'deleted' };
    }

    if (user.status !== UserStatus.active) {
      return { kind: 'suspended' };
    }

    if (current.revokedAt !== null) {
      const elapsedMs = now.getTime() - new Date(current.revokedAt).getTime();
      if (
        current.replacedById !== null &&
        elapsedMs >= -MAX_CLOCK_SKEW_MS &&
        elapsedMs <= ROTATION_GRACE_WINDOW_MS
      ) {
        return { kind: 'grace_conflict' };
      }

      await tx.refreshToken.updateMany({
        where: { familyId: current.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return { kind: 'reuse_detected' };
    }

    if (new Date(current.expiresAt) <= now) {
      return { kind: 'expired' };
    }

    const nextRawToken = generateOpaqueToken();
    const nextTokenHash = hashOpaqueToken(nextRawToken);
    const nextRow = await tx.refreshToken.create({
      data: {
        userId: current.userId,
        familyId: current.familyId,
        tokenHash: nextTokenHash,
        deviceName: meta.deviceName ?? current.deviceName,
        platform: meta.platform ?? current.platform,
        appVersion: meta.appVersion ?? current.appVersion,
        ipAddress: meta.ipAddress ?? current.ipAddress,
        userAgent: meta.userAgent ?? current.userAgent,
        expiresAt: getRefreshExpiryDate(now),
      },
      select: { id: true },
    });

    await tx.refreshToken.update({
      where: { id: current.id },
      data: {
        revokedAt: now,
        replacedById: nextRow.id,
      },
    });

    return {
      kind: 'rotated',
      user,
      refresh_token: nextRawToken,
    };
  }

  async rotate(
    rawRefreshToken: string,
    meta: SessionMetadata = {},
  ): Promise<RefreshRotationOutcome> {
    const tokenHash = hashOpaqueToken(rawRefreshToken);
    return this.prisma.withRetry(() =>
      this.prisma.$transaction((tx) => this.rotateInTx(tx, tokenHash, meta)),
    );
  }

  async logout(rawRefreshToken?: string, userId?: string) {
    if (rawRefreshToken) {
      const tokenHash = hashOpaqueToken(rawRefreshToken);
      await this.prisma.refreshToken.updateMany({
        where: {
          tokenHash,
          revokedAt: null,
          ...(userId ? { userId } : {}),
        },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  async logoutAll(userId: string, unregisterDevices = false) {
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.user.update({
        where: { id: userId },
        data: { tokenVersion: { increment: 1 } },
      });
      if (unregisterDevices) {
        await tx.deviceToken.updateMany({
          where: { userId, isActive: true },
          data: { isActive: false },
        });
      }
      return updated.count;
    });

    return { success: true, revokedCount: result };
  }

  async listSessions(userId: string, query: PaginationQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);
    const now = new Date();

    const where = {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
    };

    const [items, total] = await Promise.all([
      this.prisma.refreshToken.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          deviceName: true,
          platform: true,
          appVersion: true,
          ipAddress: true,
          userAgent: true,
          expiresAt: true,
          createdAt: true,
        },
      }),
      this.prisma.refreshToken.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async revokeSession(userId: string, sessionId: string) {
    const existing = await this.prisma.refreshToken.findFirst({
      where: { id: sessionId, userId },
      select: { id: true, revokedAt: true },
    });
    if (!existing) {
      throw new NotFoundException('Session not found');
    }
    if (!existing.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }
}
