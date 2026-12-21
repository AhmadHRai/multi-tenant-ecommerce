import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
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
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractTokenFromHeader(request);
    const secret = getAuthEnv().jwtSecret;

    if (token && secret) {
      try {
        const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
          secret,
        });
        if (payload.sub) {
          const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
            select: {
              id: true,
              email: true,
              name: true,
              platformRole: true,
              status: true,
              tokenVersion: true,
            },
          });
          const versionValid =
            payload.tv === undefined || payload.tv === user?.tokenVersion;
          if (user && user.status === UserStatus.active && versionValid) {
            request.user = {
              id: user.id,
              sub: user.id,
              email: user.email,
              name: user.name,
              platformRole: user.platformRole,
              role: user.platformRole,
              status: user.status,
            };
          }
        }
      } catch {
        // Treat invalid/expired token as guest
      }
    }
    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
