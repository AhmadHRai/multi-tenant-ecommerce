import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRole, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../common/prisma/prisma.service';

jest.mock('argon2', () => ({
  verify: jest.fn(),
  hash: jest.fn(),
}));
import { CartService } from '../cart/cart.service';
import { MailService } from '../mail/mail.service';
import { OutboxService } from '../outbox/outbox.service';
import { UsersService } from '../users/users.service';
import { AuthService, parseDurationSeconds } from './auth.service';
import { RefreshTokenService } from './refresh-token.service';

interface RefreshTxMock {
  $queryRaw: jest.Mock;
  user: { findUnique: jest.Mock };
  refreshToken: {
    create: jest.Mock;
    update: jest.Mock;
    updateMany: jest.Mock;
  };
}

describe('parseDurationSeconds', () => {
  it.each<[string | undefined, number]>([
    ['15m', 900],
    ['30s', 30],
    ['2h', 7200],
    ['7d', 604800],
    ['120', 120],
    [' 45S ', 45],
    [undefined, 900],
    ['invalid', 900],
    ['10w', 900],
    ['', 900],
  ])('parses %p into %d seconds', (input, expected) => {
    expect(parseDurationSeconds(input)).toBe(expected);
  });
});

describe('AuthService', () => {
  let service: AuthService;
  let txMock: RefreshTxMock;
  let prismaMock: {
    vendorMember: { findMany: jest.Mock };
    refreshToken: { create: jest.Mock };
    user: { findUnique: jest.Mock };
    withRetry: jest.Mock;
    $transaction: jest.Mock;
  };
  let usersServiceMock: {
    findByEmail: jest.Mock;
    create: jest.Mock;
  };
  let jwtServiceMock: {
    signAsync: jest.Mock;
    verifyAsync: jest.Mock;
  };
  let cartServiceMock: { mergeCart: jest.Mock };
  let outboxServiceMock: { enqueue: jest.Mock };
  let mailServiceMock: { encryptSecretToken: jest.Mock };

  beforeEach(async () => {
    txMock = {
      $queryRaw: jest.fn(),
      user: { findUnique: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    prismaMock = {
      vendorMember: { findMany: jest.fn().mockResolvedValue([]) },
      refreshToken: { create: jest.fn().mockResolvedValue({ id: 'rt-1' }) },
      user: { findUnique: jest.fn() },
      withRetry: jest.fn((fn: () => Promise<unknown>) => fn()),
      $transaction: jest.fn((cb: (tx: RefreshTxMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };

    usersServiceMock = {
      findByEmail: jest.fn(),
      create: jest.fn(),
    };

    jwtServiceMock = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
      verifyAsync: jest.fn(),
    };

    cartServiceMock = {
      mergeCart: jest.fn().mockResolvedValue({ warnings: [] }),
    };

    outboxServiceMock = {
      enqueue: jest.fn().mockResolvedValue({}),
    };

    mailServiceMock = {
      encryptSecretToken: jest.fn().mockReturnValue('enc-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        RefreshTokenService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: PrismaService, useValue: prismaMock },
        { provide: CartService, useValue: cartServiceMock },
        { provide: OutboxService, useValue: outboxServiceMock },
        { provide: MailService, useValue: mailServiceMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('login', () => {
    it('throws UnauthorizedException when user does not exist', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);

      await expect(
        service.login('missing@example.com', 'password123'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('throws ForbiddenException when user is suspended', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        id: 'u-1',
        email: 'suspended@example.com',
        name: 'Suspended',
        platformRole: PlatformRole.buyer,
        status: UserStatus.suspended,
        passwordHash: 'hash',
      });

      await expect(
        service.login('suspended@example.com', 'password123'),
      ).rejects.toThrow(
        new ForbiddenException('Your account has been suspended'),
      );
    });

    it('throws ForbiddenException when user is deleted', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        id: 'u-1',
        email: 'deleted@example.com',
        name: 'Deleted',
        platformRole: PlatformRole.buyer,
        status: UserStatus.deleted,
        passwordHash: 'hash',
      });

      await expect(
        service.login('deleted@example.com', 'password123'),
      ).rejects.toThrow(
        new ForbiddenException('Your account has been deleted'),
      );
    });

    it('throws UnauthorizedException when password does not match', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        id: 'u-1',
        email: 'user@example.com',
        name: 'User',
        platformRole: PlatformRole.buyer,
        status: UserStatus.active,
        passwordHash: 'stored-hash',
      });
      (argon2.verify as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login('user@example.com', 'wrong-pass'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('issues access and refresh tokens on valid credentials', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        id: 'u-1',
        email: 'user@example.com',
        name: 'Alice',
        platformRole: PlatformRole.buyer,
        status: UserStatus.active,
        passwordHash: 'stored-hash',
      });
      (argon2.verify as jest.Mock).mockResolvedValue(true);

      const res = await service.login('user@example.com', 'correct-pass');

      expect(res.access_token).toBe('signed-jwt-token');
      expect(typeof res.refresh_token).toBe('string');
      expect(res.refresh_token.length).toBeGreaterThan(10);
      expect(res.user.email).toBe('user@example.com');
      expect(prismaMock.refreshToken.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('register', () => {
    it('rejects duplicate email registration with BadRequestException', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        id: 'existing-1',
        email: 'dup@example.com',
      });

      await expect(
        service.register({
          email: 'dup@example.com',
          name: 'Dup User',
          password: 'password123',
        }),
      ).rejects.toThrow(new BadRequestException('Email already in use'));
      expect(usersServiceMock.create).not.toHaveBeenCalled();
    });

    it('hashes password and creates user session on new email', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);
      (argon2.hash as jest.Mock).mockResolvedValue('hashed-pw');
      usersServiceMock.create.mockResolvedValue({
        id: 'u-new',
        email: 'new@example.com',
        name: 'New User',
        platformRole: PlatformRole.buyer,
        status: UserStatus.active,
      });

      const res = await service.register({
        email: 'new@example.com',
        name: 'New User',
        password: 'password123',
      });

      expect(usersServiceMock.create).toHaveBeenCalledWith({
        email: 'new@example.com',
        name: 'New User',
        passwordHash: 'hashed-pw',
      });
      expect(res.access_token).toBe('signed-jwt-token');
      expect(res.user.id).toBe('u-new');
    });
  });

  describe('refresh token rotation', () => {
    const activeUser = {
      id: 'u-1',
      email: 'user@example.com',
      name: 'Alice',
      platformRole: PlatformRole.buyer,
      status: UserStatus.active,
    };

    it('rotates a valid refresh token and revokes the previous token row', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'rt-old',
          userId: 'u-1',
          familyId: 'fam-1',
          deviceName: 'Chrome',
          platform: null,
          appVersion: null,
          ipAddress: '127.0.0.1',
          userAgent: 'UA',
          expiresAt: new Date(Date.now() + 3_600_000),
          revokedAt: null,
          replacedById: null,
        },
      ]);
      txMock.user.findUnique.mockResolvedValue(activeUser);
      txMock.refreshToken.create.mockResolvedValue({ id: 'rt-new' });
      txMock.refreshToken.update.mockResolvedValue({ id: 'rt-old' });

      const result = await service.refresh('raw-refresh-token');

      expect(result.access_token).toBe('signed-jwt-token');
      expect(typeof result.refresh_token).toBe('string');
      expect(result.refresh_token).not.toBe('raw-refresh-token');
      expect(txMock.refreshToken.create).toHaveBeenCalledTimes(1);
      expect(txMock.refreshToken.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rt-old' },
          data: expect.objectContaining({
            replacedById: 'rt-new',
          }) as unknown,
        }),
      );
    });

    it('throws ConflictException (409) on concurrent replay within the grace window', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'rt-old',
          userId: 'u-1',
          familyId: 'fam-1',
          deviceName: null,
          platform: null,
          appVersion: null,
          ipAddress: null,
          userAgent: null,
          expiresAt: new Date(Date.now() + 3_600_000),
          revokedAt: new Date(Date.now() - 2_000), // 2s ago, within 10s grace window
          replacedById: 'rt-new',
        },
      ]);
      txMock.user.findUnique.mockResolvedValue(activeUser);

      await expect(service.refresh('raw-refresh-token')).rejects.toThrow(
        new ConflictException(
          'Token recently rotated, retry with latest token',
        ),
      );
      expect(txMock.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('revokes entire token family and throws UnauthorizedException on reuse outside grace window', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'rt-old',
          userId: 'u-1',
          familyId: 'fam-compromised',
          deviceName: null,
          platform: null,
          appVersion: null,
          ipAddress: null,
          userAgent: null,
          expiresAt: new Date(Date.now() + 3_600_000),
          revokedAt: new Date(Date.now() - 60_000), // 60s ago, outside grace window
          replacedById: 'rt-new',
        },
      ]);
      txMock.user.findUnique.mockResolvedValue(activeUser);
      txMock.refreshToken.updateMany.mockResolvedValue({ count: 3 });

      await expect(service.refresh('raw-refresh-token')).rejects.toThrow(
        new UnauthorizedException(
          'Refresh token reuse detected; session family revoked',
        ),
      );
      expect(txMock.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { familyId: 'fam-compromised', revokedAt: null },
        }),
      );
    });

    it('throws UnauthorizedException when refresh token is unknown', async () => {
      txMock.$queryRaw.mockResolvedValue([]);

      await expect(service.refresh('unknown-token')).rejects.toThrow(
        new UnauthorizedException('Invalid refresh token'),
      );
    });
  });
});
