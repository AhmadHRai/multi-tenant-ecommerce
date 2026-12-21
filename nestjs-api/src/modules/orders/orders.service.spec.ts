import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationType, OrderStatus, PaymentStatus } from '@prisma/client';
import { VendorContext } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { OrderShipmentsService } from './order-shipments.service';
import { OrderStockHelper } from './order-stock.helper';
import { OrdersService } from './orders.service';

interface TxMock {
  $queryRaw: jest.Mock;
  $executeRaw: jest.Mock;
  order: {
    update: jest.Mock;
    findUniqueOrThrow: jest.Mock;
  };
  orderStatusHistory: {
    create: jest.Mock;
  };
  notification: {
    create: jest.Mock;
    createMany: jest.Mock;
  };
  vendorMember: {
    findMany: jest.Mock;
  };
}

function makeVendorContext(
  permissions: VendorContext['permissions'],
): VendorContext {
  return {
    vendorId: 'vendor-1',
    memberId: 'member-1',
    roleId: 'role-1',
    roleSlug: 'staff',
    permissions,
  };
}

describe('OrdersService', () => {
  let service: OrdersService;
  let txMock: TxMock;
  let prismaMock: {
    order: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
    };
    withRetry: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { log: jest.Mock };
  let outboxMock: { enqueue: jest.Mock };
  let stockHelperMock: {
    releaseReservedStock: jest.Mock;
    applyOrderStatusInventoryEffects: jest.Mock;
  };
  let shipmentsServiceMock: {
    markPendingShipmentsDelivered: jest.Mock;
    getOrderTracking: jest.Mock;
    createShipment: jest.Mock;
    addShipmentEvent: jest.Mock;
  };

  beforeEach(async () => {
    txMock = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      order: {
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      orderStatusHistory: {
        create: jest.fn().mockResolvedValue({}),
      },
      notification: {
        create: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      vendorMember: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    prismaMock = {
      order: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      withRetry: jest.fn((fn: () => Promise<unknown>) => fn()),
      $transaction: jest.fn((cb: (tx: TxMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };

    auditMock = {
      log: jest.fn().mockResolvedValue({}),
    };

    outboxMock = {
      enqueue: jest.fn().mockResolvedValue({}),
    };

    stockHelperMock = {
      releaseReservedStock: jest.fn().mockResolvedValue(undefined),
      applyOrderStatusInventoryEffects: jest.fn().mockResolvedValue(undefined),
    };

    shipmentsServiceMock = {
      markPendingShipmentsDelivered: jest.fn().mockResolvedValue(undefined),
      getOrderTracking: jest.fn(),
      createShipment: jest.fn(),
      addShipmentEvent: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
        { provide: OutboxService, useValue: outboxMock },
        { provide: OrderStockHelper, useValue: stockHelperMock },
        { provide: OrderShipmentsService, useValue: shipmentsServiceMock },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  describe('buyerOrderDetail', () => {
    it('throws NotFoundException (404) when order is not found for user', async () => {
      prismaMock.order.findFirst.mockResolvedValue(null);

      await expect(
        service.buyerOrderDetail('user-1', 'order-missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns order detail when found', async () => {
      const orderRecord = { id: 'order-1', userId: 'user-1' };
      prismaMock.order.findFirst.mockResolvedValue(orderRecord);

      const result = await service.buyerOrderDetail('user-1', 'order-1');
      expect(result).toEqual(orderRecord);
    });
  });

  describe('cancelBuyerOrder', () => {
    it.each([OrderStatus.pending, OrderStatus.confirmed])(
      'cancels buyer order in "%s" status with stock release, audit, and outbox inside FOR UPDATE tx',
      async (initialStatus) => {
        txMock.$queryRaw.mockResolvedValue([
          {
            id: 'order-1',
            vendorId: 'vendor-1',
            userId: 'user-1',
            status: initialStatus,
            paymentStatus: PaymentStatus.paid,
          },
        ]);
        txMock.order.update.mockResolvedValue({
          id: 'order-1',
          vendorId: 'vendor-1',
          userId: 'user-1',
          status: OrderStatus.cancelled,
          paymentStatus: PaymentStatus.refunded,
          couponId: 'cpn-1',
        });
        txMock.vendorMember.findMany.mockResolvedValue([
          { userId: 'vendor-owner-1' },
        ]);

        const result = await service.cancelBuyerOrder(
          'user-1',
          'order-1',
          'Changed mind',
        );

        expect(result.status).toBe(OrderStatus.cancelled);
        expect(result.paymentStatus).toBe(PaymentStatus.refunded);
        expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
        expect(stockHelperMock.releaseReservedStock).toHaveBeenCalledWith(
          txMock,
          'vendor-1',
          'order-1',
          'user-1',
          'Buyer cancelled order (order-1): Changed mind',
        );
        expect(txMock.$executeRaw).toHaveBeenCalledTimes(1);
        expect(txMock.orderStatusHistory.create).toHaveBeenCalledWith({
          data: { orderId: 'order-1', status: OrderStatus.cancelled },
        });
        expect(txMock.notification.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              userId: 'user-1',
              type: NotificationType.order_cancelled,
            }) as unknown,
          }),
        );
        expect(txMock.notification.createMany).toHaveBeenCalledTimes(1);
        expect(auditMock.log).toHaveBeenCalledWith(
          txMock,
          expect.objectContaining({
            actorId: 'user-1',
            vendorId: 'vendor-1',
            action: 'order.cancelled',
            entityId: 'order-1',
          }),
        );
        expect(outboxMock.enqueue).toHaveBeenCalledWith(
          txMock,
          expect.objectContaining({
            aggregateType: 'Order',
            aggregateId: 'order-1',
            eventType: 'order.cancelled',
          }),
        );
      },
    );

    it.each([
      OrderStatus.shipped,
      OrderStatus.delivered,
      OrderStatus.cancelled,
    ])(
      'rejects buyer cancellation when order is in "%s" status',
      async (blockedStatus) => {
        txMock.$queryRaw.mockResolvedValue([
          {
            id: 'order-1',
            vendorId: 'vendor-1',
            userId: 'user-1',
            status: blockedStatus,
            paymentStatus: PaymentStatus.paid,
          },
        ]);

        await expect(
          service.cancelBuyerOrder('user-1', 'order-1'),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(stockHelperMock.releaseReservedStock).not.toHaveBeenCalled();
        expect(txMock.order.update).not.toHaveBeenCalled();
        expect(auditMock.log).not.toHaveBeenCalled();
        expect(outboxMock.enqueue).not.toHaveBeenCalled();
      },
    );

    it('throws NotFoundException when locked order does not exist', async () => {
      txMock.$queryRaw.mockResolvedValue([]);

      await expect(
        service.cancelBuyerOrder('user-1', 'order-missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('updateOrderStatus - RBAC enforcement', () => {
    it('throws ForbiddenException when vendorContext is missing', async () => {
      await expect(
        service.updateOrderStatus(
          'vendor-1',
          'actor-1',
          undefined,
          'order-1',
          OrderStatus.confirmed,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('rejects fulfillment transition without orders:fulfill permission', async () => {
      const ctx = makeVendorContext(['orders:read']);

      await expect(
        service.updateOrderStatus(
          'vendor-1',
          'actor-1',
          ctx,
          'order-1',
          OrderStatus.shipped,
        ),
      ).rejects.toThrow('Missing required vendor permission: orders:fulfill');
    });

    it.each([OrderStatus.return_approved, OrderStatus.return_rejected])(
      'rejects "%s" transition without returns:manage permission',
      async (targetStatus) => {
        const ctx = makeVendorContext(['orders:fulfill', 'orders:refund']);

        await expect(
          service.updateOrderStatus(
            'vendor-1',
            'actor-1',
            ctx,
            'order-1',
            targetStatus,
          ),
        ).rejects.toThrow('Missing required vendor permission: returns:manage');
      },
    );

    it('rejects refunded transition without orders:refund permission', async () => {
      const ctx = makeVendorContext(['orders:fulfill', 'returns:manage']);

      await expect(
        service.updateOrderStatus(
          'vendor-1',
          'actor-1',
          ctx,
          'order-1',
          OrderStatus.refunded,
        ),
      ).rejects.toThrow('Missing required vendor permission: orders:refund');
    });

    it('allows any transition when vendorContext has wildcard "*" permission', async () => {
      const ctx = makeVendorContext(['*']);
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'order-1',
          vendorId: 'vendor-1',
          userId: 'user-1',
          status: OrderStatus.return_approved,
          paymentStatus: PaymentStatus.paid,
        },
      ]);
      txMock.order.update.mockResolvedValue({
        id: 'order-1',
        status: OrderStatus.refunded,
        paymentStatus: PaymentStatus.refunded,
        couponId: null,
      });

      const result = await service.updateOrderStatus(
        'vendor-1',
        'actor-1',
        ctx,
        'order-1',
        OrderStatus.refunded,
      );

      expect(result.status).toBe(OrderStatus.refunded);
      expect(result.paymentStatus).toBe(PaymentStatus.refunded);
    });
  });

  describe('updateOrderStatus - VALID_TRANSITIONS state machine', () => {
    const validCases: Array<[OrderStatus, OrderStatus, VendorContext]> = [
      [
        OrderStatus.pending,
        OrderStatus.confirmed,
        makeVendorContext(['orders:fulfill']),
      ],
      [
        OrderStatus.confirmed,
        OrderStatus.processing,
        makeVendorContext(['orders:fulfill']),
      ],
      [
        OrderStatus.processing,
        OrderStatus.packed,
        makeVendorContext(['orders:fulfill']),
      ],
      [
        OrderStatus.packed,
        OrderStatus.shipped,
        makeVendorContext(['orders:fulfill']),
      ],
      [
        OrderStatus.shipped,
        OrderStatus.delivered,
        makeVendorContext(['orders:fulfill']),
      ],
      [
        OrderStatus.delivered,
        OrderStatus.return_requested,
        makeVendorContext(['orders:fulfill']),
      ],
      [
        OrderStatus.return_requested,
        OrderStatus.return_approved,
        makeVendorContext(['returns:manage']),
      ],
      [
        OrderStatus.return_requested,
        OrderStatus.return_rejected,
        makeVendorContext(['returns:manage']),
      ],
      [
        OrderStatus.return_approved,
        OrderStatus.refunded,
        makeVendorContext(['orders:refund']),
      ],
    ];

    it.each(validCases)(
      'allows valid transition from "%s" to "%s"',
      async (fromStatus, toStatus, ctx) => {
        txMock.$queryRaw.mockResolvedValue([
          {
            id: 'order-1',
            vendorId: 'vendor-1',
            userId: 'user-1',
            status: fromStatus,
            paymentStatus: PaymentStatus.pending,
          },
        ]);
        const expectedPaymentStatus =
          toStatus === OrderStatus.delivered
            ? PaymentStatus.paid
            : PaymentStatus.pending;
        txMock.order.update.mockResolvedValue({
          id: 'order-1',
          status: toStatus,
          paymentStatus: expectedPaymentStatus,
          couponId: null,
        });

        const updated = await service.updateOrderStatus(
          'vendor-1',
          'actor-1',
          ctx,
          'order-1',
          toStatus,
        );

        expect(updated.status).toBe(toStatus);
        expect(
          stockHelperMock.applyOrderStatusInventoryEffects,
        ).toHaveBeenCalledWith(txMock, {
          vendorId: 'vendor-1',
          orderId: 'order-1',
          actorId: 'actor-1',
          previousStatus: fromStatus,
          newStatus: toStatus,
          restock: false,
        });
        expect(auditMock.log).toHaveBeenCalledTimes(1);
        expect(outboxMock.enqueue).toHaveBeenCalledTimes(1);

        if (toStatus === OrderStatus.delivered) {
          expect(
            shipmentsServiceMock.markPendingShipmentsDelivered,
          ).toHaveBeenCalledWith(txMock, 'order-1');
        }
      },
    );

    const invalidCases: Array<[OrderStatus, OrderStatus]> = [
      [OrderStatus.pending, OrderStatus.shipped],
      [OrderStatus.pending, OrderStatus.delivered],
      [OrderStatus.confirmed, OrderStatus.delivered],
      [OrderStatus.shipped, OrderStatus.cancelled],
      [OrderStatus.delivered, OrderStatus.cancelled],
      [OrderStatus.cancelled, OrderStatus.confirmed],
      [OrderStatus.refunded, OrderStatus.delivered],
      [OrderStatus.return_rejected, OrderStatus.refunded],
    ];

    it.each(invalidCases)(
      'rejects invalid transition from "%s" to "%s" with BadRequestException',
      async (fromStatus, toStatus) => {
        txMock.$queryRaw.mockResolvedValue([
          {
            id: 'order-1',
            vendorId: 'vendor-1',
            userId: 'user-1',
            status: fromStatus,
            paymentStatus: PaymentStatus.paid,
          },
        ]);

        await expect(
          service.updateOrderStatus(
            'vendor-1',
            'actor-1',
            makeVendorContext(['*']),
            'order-1',
            toStatus,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(txMock.order.update).not.toHaveBeenCalled();
      },
    );

    it('returns existing order idempotently when status is unchanged', async () => {
      txMock.$queryRaw.mockResolvedValue([
        {
          id: 'order-1',
          vendorId: 'vendor-1',
          userId: 'user-1',
          status: OrderStatus.confirmed,
          paymentStatus: PaymentStatus.pending,
        },
      ]);
      const existing = { id: 'order-1', status: OrderStatus.confirmed };
      txMock.order.findUniqueOrThrow.mockResolvedValue(existing);

      const result = await service.updateOrderStatus(
        'vendor-1',
        'actor-1',
        makeVendorContext(['orders:fulfill']),
        'order-1',
        OrderStatus.confirmed,
      );

      expect(result).toEqual(existing);
      expect(txMock.order.update).not.toHaveBeenCalled();
    });
  });
});
