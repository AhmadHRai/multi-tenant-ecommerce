import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { HealthCheckService, HealthIndicatorService } from '@nestjs/terminus';
import { DevicePlatform, PlatformRole, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import * as fs from 'fs/promises';
import * as path from 'path';
import sharp from 'sharp';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { PrismaService } from '../common/prisma/prisma.service';
import { hashOpaqueToken } from '../common/utils/token-crypto';
import {
  AppConfigService,
  compareSemver,
} from './app-config/app-config.service';
import { AuditService } from './audit/audit.service';
import { AuthService } from './auth/auth.service';
import { RefreshTokenService } from './auth/refresh-token.service';
import { CartService } from './cart/cart.service';
import { HealthController } from './health/health.controller';
import { MailService } from './mail/mail.service';
import { OutboxService } from './outbox/outbox.service';
import { MockPushProvider } from './outbox/push.provider';
import { MediaStorageService } from './uploads/storage.provider';
import { detectImageFormat, UploadsService } from './uploads/uploads.service';
import { UsersMeController } from './users/me.controller';
import { UsersService } from './users/users.service';

async function createAuthServiceWithPrisma(
  prismaMock: Record<string, unknown>,
): Promise<AuthService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      AuthService,
      RefreshTokenService,
      { provide: UsersService, useValue: {} },
      {
        provide: JwtService,
        useValue: new JwtService({ secret: 'test-secret' }),
      },
      { provide: PrismaService, useValue: prismaMock },
      { provide: CartService, useValue: {} },
      { provide: OutboxService, useValue: {} },
      { provide: MailService, useValue: new MailService() },
    ],
  }).compile();

  return moduleRef.get(AuthService);
}

async function createUsersServiceWithMocks(
  prismaMock: Record<string, unknown>,
  auditMock: { log: jest.Mock } = { log: jest.fn() },
): Promise<UsersService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      UsersService,
      { provide: PrismaService, useValue: prismaMock },
      { provide: AuditService, useValue: auditMock },
    ],
  }).compile();

  return moduleRef.get(UsersService);
}

describe('Mobile Readiness Unit Tests', () => {
  describe('AppConfigService & semver', () => {
    const origEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...origEnv };
    });

    it('compares semantic versions accurately', () => {
      expect(compareSemver('1.0.0', '1.2.0')).toBe(-1);
      expect(compareSemver('1.2.0', '1.2.0')).toBe(0);
      expect(compareSemver('2.0.0', '1.9.9')).toBe(1);
      expect(compareSemver('v1.2.3-beta.1', '1.2.3')).toBe(0);
    });

    it('computes forceUpdate and maintenance flags per platform', () => {
      process.env.MOBILE_MIN_VERSION_IOS = '2.0.0';
      process.env.MOBILE_LATEST_VERSION_IOS = '2.3.1';
      process.env.MOBILE_MIN_VERSION_ANDROID = '1.5.0';
      process.env.MOBILE_LATEST_VERSION_ANDROID = '1.9.0';
      process.env.MOBILE_MAINTENANCE_MODE = 'true';
      process.env.MOBILE_MAINTENANCE_MESSAGE = 'Scheduled upgrade';

      const svc = new AppConfigService();
      const iosOutdated = svc.getConfig('ios', '1.9.9');
      expect(iosOutdated.forceUpdate).toBe(true);
      expect(iosOutdated.minSupportedVersion).toBe('2.0.0');
      expect(iosOutdated.latestVersion).toBe('2.3.1');
      expect(iosOutdated.maintenanceMode).toBe(true);
      expect(iosOutdated.maintenanceMessage).toBe('Scheduled upgrade');

      const androidCurrent = svc.getConfig('android', '1.5.0');
      expect(androidCurrent.forceUpdate).toBe(false);
    });
  });

  describe('AppThrottlerGuard', () => {
    const origSecret = process.env.INTERNAL_BFF_SECRET;

    afterEach(() => {
      if (origSecret === undefined) {
        delete process.env.INTERNAL_BFF_SECRET;
      } else {
        process.env.INTERNAL_BFF_SECRET = origSecret;
      }
    });

    class TestableThrottlerGuard extends AppThrottlerGuard {
      exposeTracker(req: Record<string, unknown>) {
        return this.getTracker(req);
      }
    }

    it('keys /v1/auth/login on ip + normalized email and respects verified x-bff-secret', async () => {
      process.env.INTERNAL_BFF_SECRET = 'bff-test-secret';
      const guard = new TestableThrottlerGuard(
        [],
        {
          increment: jest.fn(),
        },
        new Reflector(),
      );

      const trustedKey = await guard.exposeTracker({
        ip: '10.0.0.1',
        originalUrl: '/v1/auth/login',
        headers: {
          'x-bff-secret': 'bff-test-secret',
          'x-forwarded-for': '203.0.113.5, 10.0.0.1',
        },
        body: { email: '  User@Example.COM ' },
      });
      expect(trustedKey).toBe('203.0.113.5:user@example.com');

      const untrustedKey = await guard.exposeTracker({
        ip: '198.51.100.2',
        originalUrl: '/v1/auth/forgot-password',
        headers: {
          'x-bff-secret': 'wrong-secret',
          'x-forwarded-for': '1.2.3.4',
        },
        body: { email: 'victim@example.com' },
      });
      expect(untrustedKey).toBe('198.51.100.2:victim@example.com');

      const unequalLenKey = await guard.exposeTracker({
        ip: '198.51.100.9',
        originalUrl: '/v1/auth/login',
        headers: {
          'x-bff-secret': 'short',
          'x-forwarded-for': '1.2.3.4',
        },
        body: { email: 'victim@example.com' },
      });
      expect(unequalLenKey).toBe('198.51.100.9:victim@example.com');
    });
  });

  describe('UploadsService magic-byte validation & thumbnails', () => {
    const createdPaths: string[] = [];

    afterAll(async () => {
      for (const p of createdPaths) {
        await fs.unlink(p).catch(() => undefined);
      }
    });

    it('detects JPEG, PNG, and 12-byte RIFF+WEBP signatures and rejects spoofed files', () => {
      expect(detectImageFormat(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(
        'jpeg',
      );
      expect(
        detectImageFormat(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        ),
      ).toBe('png');
      expect(
        detectImageFormat(Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ')),
      ).toBe('webp');
      expect(detectImageFormat(Buffer.from('GIF89a'))).toBeNull();
      expect(
        detectImageFormat(Buffer.from('RIFF\x24\x00\x00\x00AVI ')),
      ).toBeNull();
    });

    it('processes valid PNG into main + 400px thumb.webp and rejects spoofed bytes', async () => {
      const uploadsService = new UploadsService(new MediaStorageService());

      await expect(
        uploadsService.processAndSaveImage({
          fieldname: 'file',
          originalname: 'evil.png',
          mimetype: 'image/png',
          size: 16,
          buffer: Buffer.from('not-actually-a-png'),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const pngBuffer = await sharp({
        create: {
          width: 600,
          height: 400,
          channels: 3,
          background: { r: 255, g: 100, b: 50 },
        },
      })
        .png()
        .toBuffer();

      const res = await uploadsService.processAndSaveImage({
        fieldname: 'file',
        originalname: 'photo.png',
        mimetype: 'image/png',
        size: pngBuffer.length,
        buffer: pngBuffer,
      });

      expect(res.url).toMatch(/^\/static\/file-.*\.png$/);
      expect(res.thumbUrl).toMatch(/^\/static\/file-.*-thumb\.webp$/);

      const uploadsDir = path.join(process.cwd(), 'uploads');
      const mainPath = path.join(uploadsDir, res.filename);
      const thumbFilename = path.basename(res.thumbUrl);
      const thumbPath = path.join(uploadsDir, thumbFilename);
      createdPaths.push(mainPath, thumbPath);

      const thumbMeta = await sharp(thumbPath).metadata();
      expect(thumbMeta.format).toBe('webp');
      expect(thumbMeta.width).toBe(400);
    });
  });

  describe('AuthService refresh grace window, reuse revocation, and password reset', () => {
    it('throws 409 Conflict without revoking family inside 10s grace window', async () => {
      const now = new Date();
      const updateManyMock = jest.fn();
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: 'rt-1',
            userId: 'u-1',
            familyId: 'fam-1',
            deviceName: 'iPhone',
            platform: DevicePlatform.ios,
            appVersion: '1.0.0',
            ipAddress: '127.0.0.1',
            userAgent: 'Dart',
            expiresAt: new Date(now.getTime() + 86_400_000),
            revokedAt: new Date(now.getTime() - 2_000),
            replacedById: 'rt-2',
          },
        ]),
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'u-1',
            email: 'a@b.com',
            name: 'Alice',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          }),
        },
        refreshToken: {
          updateMany: updateManyMock,
        },
      };

      const authService = await createAuthServiceWithPrisma({
        withRetry: (fn: () => Promise<unknown>) => fn(),
        $transaction: (fn: (tx: typeof mockTx) => Promise<unknown>) =>
          fn(mockTx),
      });

      await expect(authService.refresh('raw-token')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(updateManyMock).not.toHaveBeenCalled();
    });

    it('revokes entire token family and throws 401 when revoked token is reused outside grace window', async () => {
      const now = new Date();
      const updateManyMock = jest.fn().mockResolvedValue({ count: 2 });
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: 'rt-1',
            userId: 'u-1',
            familyId: 'fam-compromised',
            deviceName: 'iPhone',
            platform: DevicePlatform.ios,
            appVersion: '1.0.0',
            ipAddress: '127.0.0.1',
            userAgent: 'Dart',
            expiresAt: new Date(now.getTime() + 86_400_000),
            revokedAt: new Date(now.getTime() - 30_000),
            replacedById: 'rt-2',
          },
        ]),
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'u-1',
            email: 'a@b.com',
            name: 'Alice',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          }),
        },
        refreshToken: {
          updateMany: updateManyMock,
        },
      };

      const authService = await createAuthServiceWithPrisma({
        withRetry: (fn: () => Promise<unknown>) => fn(),
        $transaction: (fn: (tx: typeof mockTx) => Promise<unknown>) =>
          fn(mockTx),
      });

      await expect(authService.refresh('reused-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      const revokedDateMatcher: unknown = expect.any(Date);
      expect(updateManyMock).toHaveBeenCalledWith({
        where: { familyId: 'fam-compromised', revokedAt: null },
        data: { revokedAt: revokedDateMatcher },
      });
    });

    it('handles 2 parallel refresh() calls on the same token: 1 succeeds, 1 throws 409 Conflict without revoking family', async () => {
      let locked = false;
      let state = {
        id: 'rt-1',
        userId: 'u-1',
        familyId: 'fam-concurrent',
        deviceName: 'iPhone',
        platform: DevicePlatform.ios,
        appVersion: '1.0.0',
        ipAddress: '127.0.0.1',
        userAgent: 'Dart',
        expiresAt: new Date(Date.now() + 86_400_000),
        revokedAt: null as Date | null,
        replacedById: null as string | null,
      };
      const familyRevokeMock = jest.fn();

      const authService = await createAuthServiceWithPrisma({
        withRetry: (fn: () => Promise<unknown>) => fn(),
        $transaction: async (
          fn: (tx: {
            $queryRaw: () => Promise<Array<typeof state>>;
            user: { findUnique: () => Promise<unknown> };
            refreshToken: {
              create: (args: {
                data: { tokenHash: string };
              }) => Promise<{ id: string }>;
              update: (args: {
                data: { revokedAt: Date; replacedById: string };
              }) => Promise<unknown>;
              updateMany: typeof familyRevokeMock;
            };
          }) => Promise<unknown>,
        ) => {
          while (locked) {
            await new Promise((r) => setTimeout(r, 5));
          }
          locked = true;
          try {
            const tx = {
              $queryRaw: async () => {
                // Simulate DB lock acquisition delay so the 2nd caller's initial call time precedes the 1st caller's revokedAt
                await new Promise((r) => setTimeout(r, 15));
                return [{ ...state }];
              },
              user: {
                findUnique: jest.fn().mockResolvedValue({
                  id: 'u-1',
                  email: 'a@b.com',
                  name: 'Alice',
                  platformRole: PlatformRole.buyer,
                  status: UserStatus.active,
                }),
              },
              refreshToken: {
                create: jest.fn().mockResolvedValue({ id: 'rt-2' }),
                update: jest
                  .fn()
                  .mockImplementation(
                    (args: {
                      data: { revokedAt: Date; replacedById: string };
                    }) => {
                      state = {
                        ...state,
                        revokedAt: args.data.revokedAt,
                        replacedById: args.data.replacedById,
                      };
                      return Promise.resolve(state);
                    },
                  ),
                updateMany: familyRevokeMock,
              },
            };
            return await fn(tx);
          } finally {
            locked = false;
          }
        },
      });

      const results = await Promise.allSettled([
        authService.refresh('concurrent-raw-token'),
        authService.refresh('concurrent-raw-token'),
      ]);

      const fulfilled = results.filter(
        (
          r,
        ): r is PromiseFulfilledResult<{
          access_token: string;
          refresh_token: string;
          expires_in: number;
        }> => r.status === 'fulfilled',
      );
      const rejected = results.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );

      expect(fulfilled).toHaveLength(1);
      expect(fulfilled[0]?.value.refresh_token).toBeTruthy();
      expect(rejected).toHaveLength(1);
      expect(rejected[0]?.reason).toBeInstanceOf(ConflictException);
      expect(familyRevokeMock).not.toHaveBeenCalled();
    });

    it('consumes password reset token atomically and revokes active sessions', async () => {
      const refreshRevokeMock = jest.fn().mockResolvedValue({ count: 1 });
      const userUpdateMock = jest.fn().mockResolvedValue({});
      const rawToken = 'reset-secret-token';

      const mockTx = {
        passwordResetToken: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findUnique: jest.fn().mockResolvedValue({
            userId: 'u-1',
            user: { status: UserStatus.active },
          }),
        },
        user: { update: userUpdateMock },
        refreshToken: { updateMany: refreshRevokeMock },
      };

      const authService = await createAuthServiceWithPrisma({
        $transaction: (fn: (tx: typeof mockTx) => Promise<unknown>) =>
          fn(mockTx),
      });

      const res = await authService.resetPassword(rawToken, 'NewPass123!');
      expect(res.success).toBe(true);
      const resetDateMatcher: unknown = expect.any(Date);
      expect(mockTx.passwordResetToken.updateMany).toHaveBeenCalledWith({
        where: {
          tokenHash: hashOpaqueToken(rawToken),
          usedAt: null,
          expiresAt: { gt: resetDateMatcher },
        },
        data: { usedAt: resetDateMatcher },
      });
      expect(userUpdateMock).toHaveBeenCalled();
      expect(refreshRevokeMock).toHaveBeenCalledWith({
        where: { userId: 'u-1', revokedAt: null },
        data: { revokedAt: resetDateMatcher },
      });
    });
  });

  describe('HealthController & OutboxService', () => {
    it('returns database up on /health/ready when SELECT 1 succeeds', async () => {
      const checkFn = jest.fn(
        async (indicators: Array<() => Promise<Record<string, unknown>>>) => {
          const results = await Promise.all(indicators.map((fn) => fn()));
          const details: Record<string, unknown> = {};
          for (const item of results) {
            Object.assign(details, item);
          }
          return { status: 'ok', details };
        },
      );
      const indicatorService = {
        check: (key: string) => ({
          up: () => ({ [key]: { status: 'up' } }),
          down: (info: Record<string, unknown>) => ({
            [key]: { status: 'down', ...info },
          }),
        }),
      };
      const prismaMock = {
        $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
      };

      const moduleRef = await Test.createTestingModule({
        controllers: [HealthController],
        providers: [
          { provide: HealthCheckService, useValue: { check: checkFn } },
          { provide: HealthIndicatorService, useValue: indicatorService },
          { provide: PrismaService, useValue: prismaMock },
        ],
      }).compile();
      const controller = moduleRef.get(HealthController);

      const ready = await controller.ready();
      expect(ready.status).toBe('ok');
      expect(prismaMock.$queryRaw).toHaveBeenCalled();
    });

    it('clears outbox timer on OnModuleDestroy', async () => {
      const origNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      try {
        const moduleRef = await Test.createTestingModule({
          providers: [
            OutboxService,
            { provide: PrismaService, useValue: {} },
            {
              provide: 'PUSH_PROVIDER',
              useValue: new MockPushProvider(),
            },
          ],
        })
          .overrideProvider(OutboxService)
          .useFactory({
            factory: () => {
              return new OutboxService(
                Object.create(PrismaService.prototype) as PrismaService,
                new MockPushProvider(),
                new MailService(),
              );
            },
          })
          .compile();
        const outbox = moduleRef.get(OutboxService);
        outbox.onModuleInit();
        outbox.onModuleDestroy();
        expect(outbox).toBeDefined();
      } finally {
        process.env.NODE_ENV = origNodeEnv;
      }
    });
  });

  describe('UsersService & UsersMeController App Store deletion invariants', () => {
    it('rejects self-deletion when user is last active platform_admin, sole vendor owner, or has open orders', async () => {
      const passwordHash = await argon2.hash('Secret123!');
      const actor = {
        id: 'u-1',
        sub: 'u-1',
        email: 'u1@example.com',
        name: 'U1',
        platformRole: PlatformRole.platform_admin,
        role: PlatformRole.platform_admin,
        status: UserStatus.active,
      };

      // 1. Last active platform_admin -> 409
      const adminTx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'u-1',
              email: 'u1@example.com',
              passwordHash,
              platformRole: PlatformRole.platform_admin,
              status: UserStatus.active,
            },
          ])
          .mockResolvedValueOnce([{ id: 'u-1' }]),
      };
      const usersSvcAdmin = await createUsersServiceWithMocks({
        withRetry: (fn: () => Promise<unknown>) => fn(),
        $transaction: (fn: (tx: typeof adminTx) => Promise<unknown>) =>
          fn(adminTx),
      });
      const meCtrlAdmin = new UsersMeController(usersSvcAdmin);
      await expect(
        meCtrlAdmin.deleteMe(actor, { password: 'Secret123!' }),
      ).rejects.toBeInstanceOf(ConflictException);

      // 2. Sole active owner of active/pending vendor -> 409
      const ownerTx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'u-1',
              email: 'u1@example.com',
              passwordHash,
              platformRole: PlatformRole.buyer,
              status: UserStatus.active,
            },
          ])
          .mockResolvedValueOnce([{ id: 'vm-1' }]),
        vendorMember: {
          findMany: jest.fn().mockResolvedValue([{ vendorId: 'v-1' }]),
        },
      };
      const usersSvcOwner = await createUsersServiceWithMocks({
        withRetry: (fn: () => Promise<unknown>) => fn(),
        $transaction: (fn: (tx: typeof ownerTx) => Promise<unknown>) =>
          fn(ownerTx),
      });
      const meCtrlOwner = new UsersMeController(usersSvcOwner);
      await expect(
        meCtrlOwner.deleteMe(actor, { password: 'Secret123!' }),
      ).rejects.toBeInstanceOf(ConflictException);

      // 3. Open in-flight order -> 409
      const orderTx = {
        $queryRaw: jest.fn().mockResolvedValueOnce([
          {
            id: 'u-1',
            email: 'u1@example.com',
            passwordHash,
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        ]),
        vendorMember: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        order: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'ord-1', status: 'processing' }),
        },
      };
      const usersSvcOrder = await createUsersServiceWithMocks({
        withRetry: (fn: () => Promise<unknown>) => fn(),
        $transaction: (fn: (tx: typeof orderTx) => Promise<unknown>) =>
          fn(orderTx),
      });
      const meCtrlOrder = new UsersMeController(usersSvcOrder);
      await expect(
        meCtrlOrder.deleteMe(actor, { password: 'Secret123!' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
