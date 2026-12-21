import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { attachVendorScopingMock } from '../../common/prisma/prisma-mock.helper';
import { AuditService } from '../audit/audit.service';
import { InventoryService } from '../inventory/inventory.service';
import { PurchaseOrderReceivingService } from './purchase-order-receiving.service';
import { PurchasingService } from './purchasing.service';
import { SuppliersService } from './suppliers.service';

interface PurchasingTxMock {
  $queryRaw: jest.Mock;
  supplier: { findFirst: jest.Mock };
  warehouse: { findFirst: jest.Mock };
  purchaseOrder: {
    findUnique: jest.Mock;
    findFirst: jest.Mock;
    findUniqueOrThrow: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  purchaseOrderItem: {
    update: jest.Mock;
  };
  productVariant: {
    findMany: jest.Mock;
    update: jest.Mock;
  };
  inventoryLevel: {
    upsert: jest.Mock;
    findMany: jest.Mock;
    update: jest.Mock;
  };
  stockMovement: { createMany: jest.Mock };
}

describe('PurchasingService', () => {
  let service: PurchasingService;
  let txMock: PurchasingTxMock;
  let prismaMock: {
    withRetry: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { log: jest.Mock };
  let inventoryMock: { syncVariantAggregateStock: jest.Mock };
  let suppliersMock: Record<string, jest.Mock>;

  beforeEach(async () => {
    txMock = {
      $queryRaw: jest.fn(),
      supplier: { findFirst: jest.fn() },
      warehouse: { findFirst: jest.fn() },
      purchaseOrder: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      purchaseOrderItem: {
        update: jest.fn().mockResolvedValue({}),
      },
      productVariant: {
        findMany: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      inventoryLevel: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      stockMovement: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };

    prismaMock = {
      withRetry: jest.fn((fn: () => Promise<unknown>) => fn()),
      $transaction: jest.fn((cb: (tx: PurchasingTxMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };
    attachVendorScopingMock(prismaMock, txMock);

    auditMock = { log: jest.fn().mockResolvedValue({}) };
    inventoryMock = {
      syncVariantAggregateStock: jest.fn().mockResolvedValue(20),
    };
    suppliersMock = {
      listSuppliers: jest.fn(),
      createSupplier: jest.fn(),
      updateSupplier: jest.fn(),
      deleteSupplier: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchasingService,
        PurchaseOrderReceivingService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
        { provide: InventoryService, useValue: inventoryMock },
        { provide: SuppliersService, useValue: suppliersMock },
      ],
    }).compile();

    service = module.get<PurchasingService>(PurchasingService);
  });

  describe('createPurchaseOrder', () => {
    it('creates a draft purchase order with computed totalCost and audit entry', async () => {
      txMock.supplier.findFirst.mockResolvedValue({ id: 'sup-1' });
      txMock.warehouse.findFirst.mockResolvedValue({ id: 'wh-1' });
      txMock.purchaseOrder.findUnique.mockResolvedValue(null);
      txMock.productVariant.findMany.mockResolvedValue([
        { id: 'var-1' },
        { id: 'var-2' },
      ]);
      txMock.purchaseOrder.create.mockImplementation(
        (args: {
          data: {
            poNumber: string;
            status: PurchaseOrderStatus;
            totalCost: Prisma.Decimal;
          };
        }) =>
          Promise.resolve({
            id: 'po-1',
            poNumber: args.data.poNumber,
            status: args.data.status,
            totalCost: args.data.totalCost,
          }),
      );

      const po = await service.createPurchaseOrder('vendor-1', 'actor-1', {
        supplierId: 'sup-1',
        warehouseId: 'wh-1',
        poNumber: 'PO-2026-001',
        items: [
          { variantId: 'var-1', quantityOrdered: 10, unitCost: 5.5 },
          { variantId: 'var-2', quantityOrdered: 4, unitCost: 12 },
        ],
      });

      // 10 * 5.5 + 4 * 12 = 55 + 48 = 103
      expect(po.poNumber).toBe('PO-2026-001');
      expect(po.status).toBe(PurchaseOrderStatus.draft);
      expect(po.totalCost.toNumber()).toBe(103);
      expect(auditMock.log).toHaveBeenCalledWith(
        txMock,
        expect.objectContaining({ action: 'purchase_order.created' }),
      );
    });

    it('rejects duplicate poNumber with ConflictException', async () => {
      txMock.supplier.findFirst.mockResolvedValue({ id: 'sup-1' });
      txMock.warehouse.findFirst.mockResolvedValue({ id: 'wh-1' });
      txMock.purchaseOrder.findUnique.mockResolvedValue({ id: 'po-existing' });

      await expect(
        service.createPurchaseOrder('vendor-1', 'actor-1', {
          supplierId: 'sup-1',
          warehouseId: 'wh-1',
          poNumber: 'PO-DUP',
          items: [{ variantId: 'var-1', quantityOrdered: 5, unitCost: 10 }],
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects duplicate variantId lines with BadRequestException', async () => {
      txMock.supplier.findFirst.mockResolvedValue({ id: 'sup-1' });
      txMock.warehouse.findFirst.mockResolvedValue({ id: 'wh-1' });
      txMock.purchaseOrder.findUnique.mockResolvedValue(null);

      await expect(
        service.createPurchaseOrder('vendor-1', 'actor-1', {
          supplierId: 'sup-1',
          warehouseId: 'wh-1',
          items: [
            { variantId: 'var-1', quantityOrdered: 5, unitCost: 10 },
            { variantId: 'var-1', quantityOrdered: 3, unitCost: 10 },
          ],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('markOrdered', () => {
    it('increments incoming inventory and transitions draft PO to ordered', async () => {
      const poRecord = {
        id: 'po-1',
        vendorId: 'vendor-1',
        warehouseId: 'wh-1',
        status: PurchaseOrderStatus.draft,
        items: [{ id: 'poi-1', variantId: 'var-1', quantityOrdered: 15 }],
      };
      txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
      txMock.$queryRaw.mockResolvedValue([{ id: 'po-1' }]);
      txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);
      txMock.inventoryLevel.upsert.mockResolvedValue({ id: 'lvl-1' });
      txMock.purchaseOrder.update.mockResolvedValue({
        ...poRecord,
        status: PurchaseOrderStatus.ordered,
      });

      const result = await service.markOrdered('vendor-1', 'po-1', 'actor-1');

      expect(result.status).toBe(PurchaseOrderStatus.ordered);
      expect(txMock.inventoryLevel.update).toHaveBeenCalledWith({
        where: { id: 'lvl-1' },
        data: {
          incoming: { increment: 15 },
          version: { increment: 1 },
        },
      });
      expect(auditMock.log).toHaveBeenCalledWith(
        txMock,
        expect.objectContaining({ action: 'purchase_order.ordered' }),
      );
    });

    it('rejects marking non-draft PO as ordered', async () => {
      const poRecord = {
        id: 'po-1',
        vendorId: 'vendor-1',
        warehouseId: 'wh-1',
        status: PurchaseOrderStatus.ordered,
        items: [{ id: 'poi-1', variantId: 'var-1', quantityOrdered: 5 }],
      };
      txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
      txMock.$queryRaw.mockResolvedValue([{ id: 'po-1' }]);
      txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);

      await expect(
        service.markOrdered('vendor-1', 'po-1', 'actor-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('receivePurchaseOrder', () => {
    it('partially receives items, updates weighted-average costPrice, and sets status to partially_received', async () => {
      const poRecord = {
        id: 'po-1',
        poNumber: 'PO-1',
        vendorId: 'vendor-1',
        warehouseId: 'wh-1',
        status: PurchaseOrderStatus.ordered,
        receivedAt: null,
        items: [
          {
            id: 'poi-1',
            variantId: 'var-1',
            quantityOrdered: 10,
            quantityReceived: 0,
            unitCost: new Prisma.Decimal(20),
          },
        ],
      };
      txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
      txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);
      txMock.inventoryLevel.upsert.mockResolvedValue({ id: 'lvl-1' });
      txMock.inventoryLevel.findMany.mockResolvedValue([{ id: 'lvl-1' }]);
      txMock.$queryRaw
        .mockResolvedValueOnce([{ id: 'po-1' }])
        .mockResolvedValueOnce([
          {
            id: 'lvl-1',
            variantId: 'var-1',
            warehouseId: 'wh-1',
            onHand: 10,
            reserved: 0,
            incoming: 10,
          },
        ]);
      txMock.productVariant.findMany.mockResolvedValue([
        { id: 'var-1', costPrice: new Prisma.Decimal(10) },
      ]);
      txMock.purchaseOrder.update.mockImplementation(
        (args: { data: { status: PurchaseOrderStatus } }) =>
          Promise.resolve({ id: 'po-1', status: args.data.status }),
      );

      const result = await service.receivePurchaseOrder(
        'vendor-1',
        'po-1',
        'actor-1',
        {
          items: [{ purchaseOrderItemId: 'poi-1', quantityReceived: 5 }],
        },
      );

      // Weighted avg: (10 * 10 + 5 * 20) / (10 + 5) = 200 / 15 = 13.33
      expect(result.status).toBe(PurchaseOrderStatus.partially_received);
      expect(txMock.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var-1' },
        data: { costPrice: new Prisma.Decimal('13.33') },
      });
      expect(txMock.inventoryLevel.update).toHaveBeenCalledWith({
        where: { id: 'lvl-1' },
        data: {
          onHand: 15,
          incoming: 5,
          version: { increment: 1 },
        },
      });
      expect(inventoryMock.syncVariantAggregateStock).toHaveBeenCalledWith(
        txMock,
        'var-1',
      );
    });

    it('fully receives all remaining items when dto.items is omitted and sets status to received', async () => {
      const poRecord = {
        id: 'po-1',
        poNumber: 'PO-1',
        vendorId: 'vendor-1',
        warehouseId: 'wh-1',
        status: PurchaseOrderStatus.partially_received,
        receivedAt: null,
        items: [
          {
            id: 'poi-1',
            variantId: 'var-1',
            quantityOrdered: 10,
            quantityReceived: 4,
            unitCost: new Prisma.Decimal(15),
          },
        ],
      };
      txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
      txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);
      txMock.inventoryLevel.upsert.mockResolvedValue({ id: 'lvl-1' });
      txMock.inventoryLevel.findMany.mockResolvedValue([{ id: 'lvl-1' }]);
      txMock.$queryRaw
        .mockResolvedValueOnce([{ id: 'po-1' }])
        .mockResolvedValueOnce([
          {
            id: 'lvl-1',
            variantId: 'var-1',
            warehouseId: 'wh-1',
            onHand: 0,
            reserved: 0,
            incoming: 6,
          },
        ]);
      txMock.productVariant.findMany.mockResolvedValue([
        { id: 'var-1', costPrice: new Prisma.Decimal(0) },
      ]);
      txMock.purchaseOrder.update.mockImplementation(
        (args: { data: { status: PurchaseOrderStatus; receivedAt: Date } }) =>
          Promise.resolve({
            id: 'po-1',
            status: args.data.status,
            receivedAt: args.data.receivedAt,
          }),
      );

      const result = await service.receivePurchaseOrder(
        'vendor-1',
        'po-1',
        'actor-1',
        {},
      );

      expect(result.status).toBe(PurchaseOrderStatus.received);
      expect(result.receivedAt).toBeInstanceOf(Date);
      expect(txMock.purchaseOrderItem.update).toHaveBeenCalledWith({
        where: { id: 'poi-1' },
        data: { quantityReceived: 10 },
      });
    });

    it('rejects over-receiving beyond remaining quantity', async () => {
      const poRecord = {
        id: 'po-1',
        poNumber: 'PO-1',
        vendorId: 'vendor-1',
        warehouseId: 'wh-1',
        status: PurchaseOrderStatus.ordered,
        receivedAt: null,
        items: [
          {
            id: 'poi-1',
            variantId: 'var-1',
            quantityOrdered: 10,
            quantityReceived: 6,
            unitCost: new Prisma.Decimal(15),
          },
        ],
      };
      txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
      txMock.$queryRaw.mockResolvedValueOnce([{ id: 'po-1' }]);
      txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);

      await expect(
        service.receivePurchaseOrder('vendor-1', 'po-1', 'actor-1', {
          items: [{ purchaseOrderItemId: 'poi-1', quantityReceived: 5 }],
        }),
      ).rejects.toThrow(
        'Cannot receive 5 units for item poi-1; only 4 remaining',
      );
      expect(txMock.inventoryLevel.update).not.toHaveBeenCalled();
    });
  });

  describe('cancelPurchaseOrder', () => {
    it.each([PurchaseOrderStatus.received, PurchaseOrderStatus.cancelled])(
      'rejects cancelling purchase order in "%s" status',
      async (status) => {
        const poRecord = {
          id: 'po-1',
          vendorId: 'vendor-1',
          warehouseId: 'wh-1',
          status,
          items: [],
        };
        txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
        txMock.$queryRaw.mockResolvedValueOnce([{ id: 'po-1' }]);
        txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);

        await expect(
          service.cancelPurchaseOrder('vendor-1', 'po-1', 'actor-1'),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('decrements remaining incoming quantity when cancelling an ordered PO', async () => {
      const poRecord = {
        id: 'po-1',
        vendorId: 'vendor-1',
        warehouseId: 'wh-1',
        status: PurchaseOrderStatus.ordered,
        items: [
          {
            id: 'poi-1',
            variantId: 'var-1',
            quantityOrdered: 10,
            quantityReceived: 3,
          },
        ],
      };
      txMock.purchaseOrder.findFirst.mockResolvedValue(poRecord);
      txMock.purchaseOrder.findUniqueOrThrow.mockResolvedValue(poRecord);
      txMock.inventoryLevel.findMany.mockResolvedValue([
        { id: 'lvl-1', variantId: 'var-1' },
      ]);
      txMock.$queryRaw
        .mockResolvedValueOnce([{ id: 'po-1' }])
        .mockResolvedValueOnce([
          {
            id: 'lvl-1',
            variantId: 'var-1',
            warehouseId: 'wh-1',
            onHand: 5,
            reserved: 0,
            incoming: 12,
          },
        ]);
      txMock.purchaseOrder.update.mockResolvedValue({
        id: 'po-1',
        status: PurchaseOrderStatus.cancelled,
      });

      const result = await service.cancelPurchaseOrder(
        'vendor-1',
        'po-1',
        'actor-1',
      );

      expect(result.status).toBe(PurchaseOrderStatus.cancelled);
      // remaining = 10 - 3 = 7 => 12 - 7 = 5
      expect(txMock.inventoryLevel.update).toHaveBeenCalledWith({
        where: { id: 'lvl-1' },
        data: {
          incoming: 5,
          version: { increment: 1 },
        },
      });
    });

    it('throws NotFoundException when PO does not exist', async () => {
      txMock.purchaseOrder.findFirst.mockResolvedValue(null);

      await expect(
        service.cancelPurchaseOrder('vendor-1', 'po-missing', 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
