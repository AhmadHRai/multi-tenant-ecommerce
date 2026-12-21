import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PlatformRole, UserStatus, VendorMemberStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { getAuthEnv } from '../../common/config/env.schema';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../../common/utils/token-crypto';
import { CartService } from '../cart/cart.service';
import { MailService } from '../mail/mail.service';
import { OutboxService } from '../outbox/outbox.service';
import { UsersService } from '../users/users.service';
import {
  RefreshSessionUser,
  RefreshTokenService,
  SessionMetadata,
} from './refresh-token.service';

export type { SessionMetadata };

export interface RegisterInput {
  email: string;
  name: string;
  password: string;
}

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export function parseDurationSeconds(expr: string | undefined): number {
  const raw = (expr ?? '15m').trim();
  if (/^\d+$/.test(raw)) {
    return Number(raw);
  }
  const match = raw.match(/^(\d+)(s|m|h|d)$/i);
  if (!match || !match[1] || !match[2]) {
    return 900;
  }
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
    default:
      return 900;
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
    private readonly outboxService: OutboxService,
    private readonly mailService: MailService,
    private readonly refreshTokens: RefreshTokenService,
  ) {}

  private getAccessTokenTtlSeconds(): number {
    return parseDurationSeconds(getAuthEnv().accessExpiresIn);
  }

  private async signAccessToken(user: {
    id: string;
    email: string;
    name: string;
    platformRole: PlatformRole;
    tokenVersion?: number;
  }): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.platformRole,
      ...(user.tokenVersion !== undefined ? { tv: user.tokenVersion } : {}),
    });
  }

  private async mergeGuestCartSafely(
    userId: string,
    guestId: string | undefined,
    context: 'login' | 'register',
  ): Promise<string[]> {
    if (!guestId) {
      return [];
    }
    try {
      const merged = await this.cartService.mergeCart(userId, guestId);
      return merged.warnings;
    } catch (err) {
      console.error(`Failed to merge guest cart on ${context}:`, err);
      return [];
    }
  }

  private async issueAuthSession<TMembership>(
    user: RefreshSessionUser,
    memberships: TMembership[],
    meta: SessionMetadata,
    cartMergeWarnings: string[],
  ) {
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user),
      this.refreshTokens.createSession(user.id, meta),
    ]);

    return {
      access_token,
      refresh_token,
      expires_in: this.getAccessTokenTtlSeconds(),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.platformRole,
        platformRole: user.platformRole,
        status: user.status,
        memberships,
      },
      cartMergeWarnings,
    };
  }

  async login(
    email: string,
    pass: string,
    guestId?: string,
    meta: SessionMetadata = {},
  ) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === UserStatus.deleted) {
      throw new ForbiddenException('Your account has been deleted');
    }

    if (user.status !== UserStatus.active) {
      throw new ForbiddenException('Your account has been suspended');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await argon2.verify(user.passwordHash, pass);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const memberships = await this.prisma.vendorMember.findMany({
      where: {
        userId: user.id,
        status: VendorMemberStatus.active,
      },
      select: {
        id: true,
        vendorId: true,
        status: true,
        role: {
          select: {
            id: true,
            slug: true,
            name: true,
            permissions: true,
          },
        },
        vendor: {
          select: { status: true, slug: true, name: true },
        },
      },
    });

    const cartMergeWarnings = await this.mergeGuestCartSafely(
      user.id,
      guestId,
      'login',
    );
    return this.issueAuthSession(user, memberships, meta, cartMergeWarnings);
  }

  async register(
    data: RegisterInput,
    guestId?: string,
    meta: SessionMetadata = {},
  ) {
    const existing = await this.usersService.findByEmail(data.email);
    if (existing) {
      throw new BadRequestException('Email already in use');
    }
    const hash = await argon2.hash(data.password);
    const user = await this.usersService.create({
      email: data.email,
      name: data.name,
      passwordHash: hash,
    });

    const cartMergeWarnings = await this.mergeGuestCartSafely(
      user.id,
      guestId,
      'register',
    );
    return this.issueAuthSession(user, [], meta, cartMergeWarnings);
  }

  async refresh(rawRefreshToken: string, meta: SessionMetadata = {}) {
    const outcome = await this.refreshTokens.rotate(rawRefreshToken, meta);

    switch (outcome.kind) {
      case 'invalid':
        throw new UnauthorizedException('Invalid refresh token');
      case 'expired':
        throw new UnauthorizedException('Refresh token has expired');
      case 'deleted':
        throw new ForbiddenException('Your account has been deleted');
      case 'suspended':
        throw new ForbiddenException('Your account has been suspended');
      case 'grace_conflict':
        throw new ConflictException(
          'Token recently rotated, retry with latest token',
        );
      case 'reuse_detected':
        throw new UnauthorizedException(
          'Refresh token reuse detected; session family revoked',
        );
      case 'rotated': {
        const access_token = await this.signAccessToken(outcome.user);
        return {
          access_token,
          refresh_token: outcome.refresh_token,
          expires_in: this.getAccessTokenTtlSeconds(),
        };
      }
    }
  }

  logout(rawRefreshToken?: string, userId?: string) {
    return this.refreshTokens.logout(rawRefreshToken, userId);
  }

  logoutAll(userId: string, unregisterDevices = false) {
    return this.refreshTokens.logoutAll(userId, unregisterDevices);
  }

  listSessions(userId: string, query: PaginationQueryDto = {}) {
    return this.refreshTokens.listSessions(userId, query);
  }

  revokeSession(userId: string, sessionId: string) {
    return this.refreshTokens.revokeSession(userId, sessionId);
  }

  async forgotPassword(email: string) {
    const user = await this.usersService.findByEmail(email);
    if (user && user.status === UserStatus.active) {
      const rawToken = generateOpaqueToken();
      const tokenHash = hashOpaqueToken(rawToken);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS);

      await this.prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: now },
        });

        const created = await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
          select: { id: true },
        });

        await this.outboxService.enqueue(tx, {
          aggregateType: 'User',
          aggregateId: user.id,
          eventType: 'auth.password_reset',
          payload: {
            userId: user.id,
            email: user.email,
            tokenId: created.id,
            encryptedToken: this.mailService.encryptSecretToken(rawToken),
            expiresAt: expiresAt.toISOString(),
          },
        });
      });
    }

    return {
      message:
        'If an account with that email exists, a password reset link has been sent.',
    };
  }

  async resetPassword(rawToken: string, newPassword: string) {
    const tokenHash = hashOpaqueToken(rawToken);
    const now = new Date();
    const nextPasswordHash = await argon2.hash(newPassword);

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          tokenHash,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        throw new BadRequestException(
          'Invalid or expired password reset token',
        );
      }

      const tokenRecord = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        select: {
          userId: true,
          user: { select: { status: true } },
        },
      });

      if (!tokenRecord) {
        throw new BadRequestException(
          'Invalid or expired password reset token',
        );
      }

      if (tokenRecord.user.status !== UserStatus.active) {
        throw new ForbiddenException(
          tokenRecord.user.status === UserStatus.deleted
            ? 'Your account has been deleted'
            : 'Your account has been suspended',
        );
      }

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          passwordHash: nextPasswordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await tx.refreshToken.updateMany({
        where: { userId: tokenRecord.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    return {
      success: true,
      message: 'Password has been reset successfully.',
    };
  }

  async verify(token: string) {
    let payload: { sub?: string };
    try {
      payload = await this.jwtService.verifyAsync<{ sub?: string }>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (!payload.sub) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        platformRole: true,
        status: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    if (user.status === UserStatus.deleted) {
      throw new ForbiddenException('Your account has been deleted');
    }

    if (user.status !== UserStatus.active) {
      throw new ForbiddenException('Your account has been suspended');
    }

    return {
      sub: user.id,
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.platformRole,
      platformRole: user.platformRole,
      status: user.status,
    };
  }
}
