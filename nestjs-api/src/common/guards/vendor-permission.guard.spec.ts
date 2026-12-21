import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { VendorMemberStatus, VendorStatus } from '@prisma/client';
import { VendorPermission } from '../constants/vendor-permissions';
import { RequestWithUser } from '../decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { VendorPermissionGuard } from './vendor-permission.guard';

function makeExecutionContext(
  request: Partial<RequestWithUser>,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => () => undefined,
    getClass: () => class DummyController {},
  } as unknown as ExecutionContext;
}

describe('VendorPermissionGuard', () => {
  let guard: VendorPermissionGuard;
  let reflectorMock: { getAllAndOverride: jest.Mock };
  let prismaMock: { vendorMember: { findUnique: jest.Mock } };

  beforeEach(() => {
    reflectorMock = { getAllAndOverride: jest.fn() };
    prismaMock = { vendorMember: { findUnique: jest.fn() } };
    guard = new VendorPermissionGuard(
      reflectorMock as unknown as Reflector,
      prismaMock as unknown as PrismaService,
    );
  });

  it('throws ForbiddenException when user is not authenticated', async () => {
    const ctx = makeExecutionContext({ headers: {}, params: {} });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException('Authentication required'),
    );
  });

  it('throws ForbiddenException when vendorId is missing', async () => {
    const ctx = makeExecutionContext({
      user: { id: 'u-1' } as RequestWithUser['user'],
      headers: {},
      params: {},
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException('Vendor context is missing'),
    );
  });

  it('throws ForbiddenException when vendor membership is suspended', async () => {
    prismaMock.vendorMember.findUnique.mockResolvedValue({
      id: 'vm-1',
      roleId: 'role-1',
      status: VendorMemberStatus.suspended,
      role: { slug: 'staff', permissions: ['orders:read'] },
      vendor: { id: 'v-1', status: VendorStatus.active },
    });

    const ctx = makeExecutionContext({
      user: { id: 'u-1' } as RequestWithUser['user'],
      headers: { 'x-vendor-id': 'v-1' },
      params: {},
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException('Vendor membership is not active'),
    );
  });

  it('throws ForbiddenException when vendor store is suspended', async () => {
    prismaMock.vendorMember.findUnique.mockResolvedValue({
      id: 'vm-1',
      roleId: 'role-1',
      status: VendorMemberStatus.active,
      role: { slug: 'owner', permissions: ['*'] },
      vendor: { id: 'v-1', status: VendorStatus.suspended },
    });

    const ctx = makeExecutionContext({
      user: { id: 'u-1' } as RequestWithUser['user'],
      headers: {},
      params: { vendorId: 'v-1' },
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException('Vendor store is not active'),
    );
  });

  it('allows access when role grants wildcard "*" permission', async () => {
    prismaMock.vendorMember.findUnique.mockResolvedValue({
      id: 'vm-1',
      roleId: 'role-owner',
      status: VendorMemberStatus.active,
      role: { slug: 'owner', permissions: ['*'] },
      vendor: { id: 'v-1', status: VendorStatus.active },
    });
    reflectorMock.getAllAndOverride.mockReturnValue([
      'orders:refund',
      'inventory:write',
    ] satisfies VendorPermission[]);

    const req: Partial<RequestWithUser> = {
      user: { id: 'u-1' } as RequestWithUser['user'],
      headers: { 'x-vendor-id': 'v-1' },
      params: {},
    };
    const allowed = await guard.canActivate(makeExecutionContext(req));

    expect(allowed).toBe(true);
    expect(req.vendorId).toBe('v-1');
    expect(req.vendorContext).toEqual({
      vendorId: 'v-1',
      memberId: 'vm-1',
      roleId: 'role-owner',
      roleSlug: 'owner',
      permissions: ['*'],
    });
  });

  it('allows access on exact permission match', async () => {
    prismaMock.vendorMember.findUnique.mockResolvedValue({
      id: 'vm-2',
      roleId: 'role-fulfill',
      status: VendorMemberStatus.active,
      role: {
        slug: 'fulfillment',
        permissions: ['orders:read', 'orders:fulfill'],
      },
      vendor: { id: 'v-1', status: VendorStatus.active },
    });
    reflectorMock.getAllAndOverride.mockReturnValue([
      'orders:fulfill',
    ] satisfies VendorPermission[]);

    const req: Partial<RequestWithUser> = {
      user: { id: 'u-2' } as RequestWithUser['user'],
      headers: { 'x-vendor-id': 'v-1' },
      params: {},
    };

    expect(await guard.canActivate(makeExecutionContext(req))).toBe(true);
  });

  it('rejects with ForbiddenException (403) when required permission is missing', async () => {
    prismaMock.vendorMember.findUnique.mockResolvedValue({
      id: 'vm-2',
      roleId: 'role-viewer',
      status: VendorMemberStatus.active,
      role: { slug: 'viewer', permissions: ['orders:read'] },
      vendor: { id: 'v-1', status: VendorStatus.active },
    });
    reflectorMock.getAllAndOverride.mockReturnValue([
      'orders:refund',
    ] satisfies VendorPermission[]);

    const req: Partial<RequestWithUser> = {
      user: { id: 'u-2' } as RequestWithUser['user'],
      headers: { 'x-vendor-id': 'v-1' },
      params: {},
    };

    await expect(guard.canActivate(makeExecutionContext(req))).rejects.toThrow(
      new ForbiddenException(
        'Missing required vendor permission(s): orders:refund',
      ),
    );
  });
});
