import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformRole } from '@prisma/client';
import { RequestWithUser } from '../decorators/current-user.decorator';
import { PlatformRolesGuard } from './roles.guard';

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

describe('PlatformRolesGuard', () => {
  let guard: PlatformRolesGuard;
  let reflectorMock: { getAllAndOverride: jest.Mock };

  beforeEach(() => {
    reflectorMock = { getAllAndOverride: jest.fn() };
    guard = new PlatformRolesGuard(reflectorMock as unknown as Reflector);
  });

  it('allows request when no platform roles metadata is required', () => {
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(makeExecutionContext({}))).toBe(true);
  });

  it('throws ForbiddenException when user is missing on role-protected route', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([
      PlatformRole.platform_admin,
    ]);

    expect(() => guard.canActivate(makeExecutionContext({}))).toThrow(
      new ForbiddenException('Missing authenticated user'),
    );
  });

  it('allows request when user platformRole matches required roles', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([
      PlatformRole.platform_admin,
    ]);
    const ctx = makeExecutionContext({
      user: {
        id: 'admin-1',
        platformRole: PlatformRole.platform_admin,
      } as RequestWithUser['user'],
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('throws ForbiddenException when user platformRole does not match required roles', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([
      PlatformRole.platform_admin,
    ]);
    const ctx = makeExecutionContext({
      user: {
        id: 'user-1',
        platformRole: PlatformRole.buyer,
      } as RequestWithUser['user'],
    });

    expect(() => guard.canActivate(ctx)).toThrow(
      new ForbiddenException('Insufficient platform role for this operation'),
    );
  });
});
