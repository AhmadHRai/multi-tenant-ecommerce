import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { VendorMemberStatus, VendorStatus } from '@prisma/client';
import { VendorPermission } from '../constants/vendor-permissions';
import { RequestWithUser } from '../decorators/current-user.decorator';
import { VENDOR_PERMISSIONS_KEY } from '../decorators/vendor-permissions.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VendorPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user?.id) {
      throw new ForbiddenException('Authentication required');
    }

    const rawVendorId =
      request.params?.vendorId ?? request.headers['x-vendor-id'];

    const vendorId = Array.isArray(rawVendorId) ? rawVendorId[0] : rawVendorId;

    if (!vendorId) {
      throw new ForbiddenException('Vendor context is missing');
    }

    const membership = await this.prisma.vendorMember.findUnique({
      where: {
        userId_vendorId: {
          userId: user.id,
          vendorId,
        },
      },
      include: {
        role: true,
        vendor: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('User does not belong to this vendor');
    }

    if (membership.status !== VendorMemberStatus.active) {
      throw new ForbiddenException('Vendor membership is not active');
    }

    if (membership.vendor.status !== VendorStatus.active) {
      throw new ForbiddenException('Vendor store is not active');
    }

    const requiredPermissions = this.reflector.getAllAndOverride<
      VendorPermission[]
    >(VENDOR_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    const grantedPermissions = membership.role.permissions;

    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasWildcard = grantedPermissions.includes('*');
      if (!hasWildcard) {
        const hasAll = requiredPermissions.every((perm) =>
          grantedPermissions.includes(perm),
        );
        if (!hasAll) {
          throw new ForbiddenException(
            `Missing required vendor permission(s): ${requiredPermissions.join(', ')}`,
          );
        }
      }
    }

    request.vendorId = vendorId;
    request.vendorContext = {
      vendorId,
      memberId: membership.id,
      roleId: membership.roleId,
      roleSlug: membership.role.slug,
      permissions: grantedPermissions,
    };

    return true;
  }
}
