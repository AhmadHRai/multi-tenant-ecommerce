import { Test, TestingModule } from '@nestjs/testing';
import { OutboxStatus } from '@prisma/client';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { OutboxService } from './outbox.service';
import { PUSH_PROVIDER } from './push.provider';

describe('OutboxService', () => {
  let service: OutboxService;
  let txMock: {
    $queryRaw: jest.Mock;
    outboxEvent: {
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let prismaMock: {
    $transaction: jest.Mock;
    outboxEvent: { update: jest.Mock };
    deviceToken: { findMany: jest.Mock; updateMany: jest.Mock };
  };
  let pushProviderMock: { sendToDevices: jest.Mock };
  let mailServiceMock: {
    decryptSecretToken: jest.Mock;
    sendPasswordResetEmail: jest.Mock;
  };

  beforeEach(async () => {
    txMock = {
      $queryRaw: jest.fn(),
      outboxEvent: {
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    prismaMock = {
      $transaction: jest.fn((cb: (tx: typeof txMock) => Promise<unknown>) =>
        cb(txMock),
      ),
      outboxEvent: { update: jest.fn().mockResolvedValue({}) },
      deviceToken: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    pushProviderMock = {
      sendToDevices: jest
        .fn()
        .mockResolvedValue({ delivered: 1, invalidTokens: [] }),
    };

    mailServiceMock = {
      decryptSecretToken: jest.fn(),
      sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutboxService,
        { provide: PrismaService, useValue: prismaMock },
        {
          provide: PUSH_PROVIDER,
          useValue: pushProviderMock,
        },
        { provide: MailService, useValue: mailServiceMock },
      ],
    }).compile();

    service = module.get<OutboxService>(OutboxService);
  });

  describe('enqueue', () => {
    it('creates a pending OutboxEvent inside the provided transaction', async () => {
      const nextRunAt = new Date('2026-01-01T00:00:00Z');
      txMock.outboxEvent.create.mockResolvedValue({
        id: 'evt-1',
        status: OutboxStatus.pending,
      });

      const created = await service.enqueue(
        txMock as unknown as PrismaTransactionClient,
        {
          aggregateType: 'Order',
          aggregateId: 'ord-1',
          eventType: 'order.cancelled',
          payload: { userId: 'u-1', orderId: 'ord-1' },
          nextRunAt,
        },
      );

      expect(created.id).toBe('evt-1');
      expect(txMock.outboxEvent.create).toHaveBeenCalledWith({
        data: {
          aggregateType: 'Order',
          aggregateId: 'ord-1',
          eventType: 'order.cancelled',
          payload: { userId: 'u-1', orderId: 'ord-1' },
          status: OutboxStatus.pending,
          nextRunAt,
        },
      });
    });
  });

  describe('processBatch', () => {
    it('marks claimed event completed and deactivates invalid push tokens on success', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'evt-1',
          aggregateType: 'Order',
          aggregateId: 'ord-1',
          eventType: 'order.status_changed',
          payload: {
            userId: 'u-1',
            title: 'Order Shipped',
            message: 'Your order is on the way',
          },
          attempts: 0,
        },
      ]);
      prismaMock.deviceToken.findMany.mockResolvedValue([
        { token: 'tok-valid', platform: 'ios' },
        { token: 'tok-dead', platform: 'android' },
      ]);
      pushProviderMock.sendToDevices.mockResolvedValue({
        delivered: 1,
        invalidTokens: ['tok-dead'],
      });

      const count = await service.processBatch(10);

      expect(count).toBe(1);
      expect(txMock.outboxEvent.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['evt-1'] } },
          data: expect.objectContaining({
            status: OutboxStatus.processing,
          }) as unknown,
        }),
      );
      expect(prismaMock.deviceToken.updateMany).toHaveBeenCalledWith({
        where: { token: { in: ['tok-dead'] } },
        data: { isActive: false },
      });
      expect(prismaMock.outboxEvent.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'evt-1' },
          data: expect.objectContaining({
            status: OutboxStatus.completed,
            lastError: null,
          }) as unknown,
        }),
      );
    });

    it('re-queues event as pending with incremented attempts when dispatch fails below max attempts', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'evt-retry',
          aggregateType: 'Order',
          aggregateId: 'ord-2',
          eventType: 'order.status_changed',
          payload: { userId: 'u-1' },
          attempts: 1,
        },
      ]);
      prismaMock.deviceToken.findMany.mockResolvedValue([
        { token: 'tok-1', platform: 'ios' },
      ]);
      pushProviderMock.sendToDevices.mockRejectedValue(
        new Error('Push provider timeout'),
      );

      const count = await service.processBatch(10);

      expect(count).toBe(1);
      expect(prismaMock.outboxEvent.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'evt-retry' },
          data: expect.objectContaining({
            status: OutboxStatus.pending,
            attempts: 2,
            lastError: 'Push provider timeout',
          }) as unknown,
        }),
      );
    });

    it('marks event as permanently failed when max attempts (5) is reached', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'evt-max',
          aggregateType: 'Order',
          aggregateId: 'ord-3',
          eventType: 'order.status_changed',
          payload: { userId: 'u-1' },
          attempts: 4,
        },
      ]);
      prismaMock.deviceToken.findMany.mockResolvedValue([
        { token: 'tok-1', platform: 'ios' },
      ]);
      pushProviderMock.sendToDevices.mockRejectedValue(
        new Error('Permanent failure'),
      );

      await service.processBatch(10);

      expect(prismaMock.outboxEvent.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'evt-max' },
          data: expect.objectContaining({
            status: OutboxStatus.failed,
            attempts: 5,
            lastError: 'Permanent failure',
          }) as unknown,
        }),
      );
    });

    it('sends password reset email and scrubs encrypted token from payload', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'evt-reset',
          aggregateType: 'User',
          aggregateId: 'u-1',
          eventType: 'auth.password_reset',
          payload: {
            userId: 'u-1',
            email: 'alice@example.com',
            tokenId: 'prt-1',
            encryptedToken: 'enc-secret',
            expiresAt: '2026-01-01T01:00:00.000Z',
          },
          attempts: 0,
        },
      ]);
      mailServiceMock.decryptSecretToken.mockReturnValue('raw-secret-token');

      await service.processBatch(10);

      expect(mailServiceMock.sendPasswordResetEmail).toHaveBeenCalledWith({
        to: 'alice@example.com',
        rawToken: 'raw-secret-token',
        expiresAt: '2026-01-01T01:00:00.000Z',
      });
      expect(prismaMock.outboxEvent.update).toHaveBeenCalledWith({
        where: { id: 'evt-reset' },
        data: {
          payload: {
            userId: 'u-1',
            email: 'alice@example.com',
            expiresAt: '2026-01-01T01:00:00.000Z',
            tokenScrubbed: true,
            tokenId: 'prt-1',
          },
        },
      });
    });
  });
});
