import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { PlatformRole, UserStatus } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  sub: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  role: PlatformRole;
  status: UserStatus;
}

export interface VendorContext {
  vendorId: string;
  memberId: string;
  roleId: string;
  roleSlug: string;
  permissions: string[];
}

export interface RequestWithUser extends Request {
  user: AuthenticatedUser;
  vendorId?: string;
  vendorContext?: VendorContext;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<RequestWithUser>();
    return request.user;
  },
);

export const CurrentVendor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest<RequestWithUser>();
    return request.vendorId;
  },
);

export const CurrentVendorContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): VendorContext | undefined => {
    const request = ctx.switchToHttp().getRequest<RequestWithUser>();
    return request.vendorContext;
  },
);
