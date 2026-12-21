import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from '@prisma/client';
import { Request } from 'express';
import { getAuthEnv } from '../config/env.schema';
import { RequestWithUser } from '../decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

interface JwtPayload {
  sub?: string;
  tv?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Authentication token is missing');
    }

    const secret = getAuthEnv().jwtSecret;
    if (!secret) {
      throw new InternalServerErrorException('JWT_SECRET is not configured');
    }

    let userId: string;
    let tokenVersionClaim: number | undefined;
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
      });
      if (!payload.sub) {
        throw new UnauthorizedException('Invalid token payload');
      }
      userId = payload.sub;
      tokenVersionClaim =
        typeof payload.tv === 'number' ? payload.tv : undefined;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Invalid or expired token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        platformRole: true,
        status: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    if (
      tokenVersionClaim !== undefined &&
      tokenVersionClaim !== user.tokenVersion
    ) {
      throw new UnauthorizedException('Token has been revoked');
    }

    if (user.status === UserStatus.deleted) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        errorCode: 'ACCOUNT_DELETED',
        message: 'Your account has been deleted',
      });
    }

    if (user.status !== UserStatus.active) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        errorCode: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended',
      });
    }

    request.user = {
      id: user.id,
      sub: user.id,
      email: user.email,
      name: user.name,
      platformRole: user.platformRole,
      role: user.platformRole,
      status: user.status,
    };

    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
