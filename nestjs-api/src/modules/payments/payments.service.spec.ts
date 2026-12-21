import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  OrderStatus,
  PaymentIntentStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OrdersService } from '../orders/orders.service';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prismaMock: {
    withRetry: jest.Mock;
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    paymentIntent: {
      create: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      update: jest.Mock;
    };
    order: {
      findMany: jest.Mock;
      update: jest.Mock;
    };
    orderStatusHistory: {
      create: jest.Mock;
    };
  };
  let ordersServiceMock: {
    releaseReservedStock: jest.Mock;
  };
  let auditMock: {
    log: jest.Mock;
  };

  const originalNodeEnv = process.env.NODE_ENV;
  const originalAllowMock = process.env.ALLOW_MOCK_PAYMENTS;

  beforeEach(async () => {
    ordersServiceMock = {
      releaseReservedStock: jest.fn().mockResolvedValue(undefined),
    };
    auditMock = {
      log: jest.fn().mockResolvedValue(undefined),
    };
    prismaMock = {
      withRetry: jest.fn((fn: () => Promise<unknown>) => fn()),
      $transaction: jest.fn((fn: (tx: typeof prismaMock) => Promise<unknown>) =>
        fn(prismaMock),
      ),
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      paymentIntent: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      order: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      orderStatusHistory: {
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: OrdersService, useValue: ordersServiceMock },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalAllowMock === undefined) {
      delete process.env.ALLOW_MOCK_PAYMENTS;
    } else {
      process.env.ALLOW_MOCK_PAYMENTS = originalAllowMock;
    }
  });

  describe('assertMethodAllowed', () => {
    it('allows cod even when NODE_ENV=production', () => {
      process.env.NODE_ENV = 'production';
      process.env.ALLOW_MOCK_PAYMENTS = 'false';

      expect(() =>
        service.assertMethodAllowed(PaymentMethod.cod),
      ).not.toThrow();
    });

    it('strictly forbids mock payments when NODE_ENV=production even if ALLOW_MOCK_PAYMENTS=true', () => {
      process.env.NODE_ENV = 'production';
      process.env.ALLOW_MOCK_PAYMENTS = 'true';

      expect(() => service.assertMethodAllowed(PaymentMethod.mock)).toThrow(
        ForbiddenException,
      );
    });

    it('forbids mock payments when ALLOW_MOCK_PAYMENTS=false', () => {
      process.env.NODE_ENV = 'test';
      process.env.ALLOW_MOCK_PAYMENTS = 'false';

      expect(() => service.assertMethodAllowed(PaymentMethod.mock)).toThrow(
        ForbiddenException,
      );
    });

    it('allows mock payments when NODE_ENV=test and ALLOW_MOCK_PAYMENTS=true', () => {
      process.env.NODE_ENV = 'test';
      process.env.ALLOW_MOCK_PAYMENTS = 'true';

      expect(() =>
        service.assertMethodAllowed(PaymentMethod.mock),
      ).not.toThrow();
    });
  });

  describe('confirmMockPayment', () => {
    const baseIntentRecord = {
      id: 'pi-1',
      checkoutSessionId: 'cs-1',
      userId: 'user-1',
      provider: 'mock',
      method: PaymentMethod.mock,
      status: PaymentIntentStatus.requires_payment,
      amount: new Prisma.Decimal('99.50'),
      currency: 'USD',
      clientSecret: 'mock_secret_abc',
      failureReason: null,
      expiresAt: new Date(Date.now() + 300_000),
      completedAt: null,
      createdAt: new Date(),
    };

    it('transitions pending orders to confirmed/paid when outcome=succeeded', async () => {
      process.env.NODE_ENV = 'test';
      process.env.ALLOW_MOCK_PAYMENTS = 'true';

      prismaMock.$queryRaw.mockResolvedValue([
        {
          id: 'pi-1',
          checkoutSessionId: 'cs-1',
          userId: 'user-1',
          method: PaymentMethod.mock,
          status: PaymentIntentStatus.requires_payment,
          expiresAt: new Date(Date.now() + 300_000),
        },
      ]);
      prismaMock.paymentIntent.update.mockResolvedValue({
        ...baseIntentRecord,
        status: PaymentIntentStatus.succeeded,
        completedAt: new Date(),
      });
      prismaMock.order.findMany.mockResolvedValue([
        { id: 'ord-1', vendorId: 'vendor-1' },
      ]);
      prismaMock.order.update.mockResolvedValue({});
      prismaMock.orderStatusHistory.create.mockResolvedValue({});

      const res = await service.confirmMockPayment('user-1', 'pi-1', {
        outcome: 'succeeded',
      });

      expect(res.status).toBe(PaymentIntentStatus.succeeded);
      expect(res.amount).toBe('99.50');
      expect(prismaMock.order.update).toHaveBeenCalledWith({
        where: { id: 'ord-1' },
        data: {
          status: OrderStatus.confirmed,
          paymentStatus: PaymentStatus.paid,
        },
      });
      expect(auditMock.log).toHaveBeenCalledTimes(1);
    });

    it('releases reserved stock and cancels pending orders when outcome=failed', async () => {
      process.env.NODE_ENV = 'test';
      process.env.ALLOW_MOCK_PAYMENTS = 'true';

      prismaMock.$queryRaw.mockResolvedValue([
        {
          id: 'pi-1',
          checkoutSessionId: 'cs-1',
          userId: 'user-1',
          method: PaymentMethod.mock,
          status: PaymentIntentStatus.requires_payment,
          expiresAt: new Date(Date.now() + 300_000),
        },
      ]);
      prismaMock.paymentIntent.update.mockResolvedValue({});
      prismaMock.order.findMany.mockResolvedValue([
        { id: 'ord-1', vendorId: 'vendor-1', couponId: 'cpn-1' },
      ]);
      prismaMock.order.update.mockResolvedValue({});
      prismaMock.orderStatusHistory.create.mockResolvedValue({});
      prismaMock.paymentIntent.findUniqueOrThrow.mockResolvedValue({
        ...baseIntentRecord,
        status: PaymentIntentStatus.failed,
        failureReason: 'Card declined',
        completedAt: new Date(),
      });

      const res = await service.confirmMockPayment('user-1', 'pi-1', {
        outcome: 'failed',
        failureReason: 'Card declined',
      });

      expect(res.status).toBe(PaymentIntentStatus.failed);
      expect(res.failureReason).toBe('Card declined');
      expect(ordersServiceMock.releaseReservedStock).toHaveBeenCalledWith(
        prismaMock,
        'vendor-1',
        'ord-1',
        'user-1',
        'Payment failed: Card declined',
      );
      expect(prismaMock.order.update).toHaveBeenCalledWith({
        where: { id: 'ord-1' },
        data: {
          status: OrderStatus.cancelled,
          paymentStatus: PaymentStatus.failed,
        },
      });
      expect(prismaMock.$executeRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('expireStaleIntents', () => {
    it('expires stale intents, releases reserved stock, and cancels pending orders', async () => {
      prismaMock.paymentIntent.findMany.mockResolvedValue([
        { id: 'pi-stale-1', checkoutSessionId: 'cs-stale', userId: 'user-9' },
      ]);
      prismaMock.$queryRaw.mockResolvedValue([
        { id: 'pi-stale-1', status: PaymentIntentStatus.requires_payment },
      ]);
      prismaMock.paymentIntent.update.mockResolvedValue({});
      prismaMock.order.findMany.mockResolvedValue([
        { id: 'ord-stale-1', vendorId: 'vendor-9', couponId: null },
      ]);
      prismaMock.order.update.mockResolvedValue({});
      prismaMock.orderStatusHistory.create.mockResolvedValue({});

      const count = await service.expireStaleIntents(10);

      expect(count).toBe(1);
      expect(prismaMock.paymentIntent.update).toHaveBeenCalledWith({
        where: { id: 'pi-stale-1' },
        data: {
          status: PaymentIntentStatus.expired,
          failureReason: 'Payment window expired',
          completedAt: expect.any(Date) as Date,
        },
      });
      expect(ordersServiceMock.releaseReservedStock).toHaveBeenCalledWith(
        prismaMock,
        'vendor-9',
        'ord-stale-1',
        'user-9',
        'Payment expired: Payment window expired',
      );
      expect(prismaMock.order.update).toHaveBeenCalledWith({
        where: { id: 'ord-stale-1' },
        data: {
          status: OrderStatus.cancelled,
          paymentStatus: PaymentStatus.failed,
        },
      });
    });
  });
});
