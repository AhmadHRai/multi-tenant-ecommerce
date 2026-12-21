import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotificationType,
  Prisma,
  StockMovementReason,
  StockMovementReferenceType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { attachVendorScopingMock } from '../../common/prisma/prisma-mock.helper';
import { AuditService } from '../audit/audit.service';
import { InventoryService } from './inventory.service';
import { StockTransfersService } from './stock-transfers.service';
import { WarehousesService } from './warehouses.service';

interface InventoryTxMock {
  warehouse: { findFirst: jest.Mock };
  inventoryLevel: {
    upsert: jest.Mock;
    update: jest.Mock;
    findMany: jest.Mock;
  };
  productVariant: { update: jest.Mock };
  stockMovement: { create: jest.Mock };
  vendorMember: { findMany: jest.Mock };
  notification: { createMany: jest.Mock };
  $queryRaw: jest.Mock;
}

describe('InventoryService', () => {
  let service: InventoryService;
  let txMock: InventoryTxMock;
  let prismaMock: {
    productVariant: { findFirst: jest.Mock };
    withRetry: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { log: jest.Mock };
  let warehousesMock: Record<string, jest.Mock>;
  let transfersMock: Record<string, jest.Mock>;

  const defaultVariant = {
    id: 'var-1',
    sku: 'SKU-1',
    costPrice: new Prisma.Decimal(12.5),
    product: { id: 'prod-1', vendorId: 'vendor-1' },
  };

  const defaultWarehouse = {
    id: 'wh-1',
    vendorId: 'vendor-1',
    code: 'MAIN',
    isActive: true,
    isDefault: true,
  };

  beforeEach(async () => {
    txMock = {
      warehouse: { findFirst: jest.fn().mockResolvedValue(defaultWarehouse) },
      inventoryLevel: {
        upsert: jest.fn().mockResolvedValue({ id: 'lvl-1' }),
        update: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
      },
      productVariant: { update: jest.fn().mockResolvedValue({}) },
      stockMovement: { create: jest.fn().mockResolvedValue({ id: 'mov-1' }) },
      vendorMember: {
        findMany: jest.fn().mockResolvedValue([{ userId: 'owner-1' }]),
      },
      notification: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      $queryRaw: jest.fn(),
    };

    prismaMock = {
      productVariant: {
        findFirst: jest.fn().mockResolvedValue(defaultVariant),
      },
      withRetry: jest.fn((fn: () => Promise<unknown>) => fn()),
      $transaction: jest.fn((cb: (tx: InventoryTxMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };
    attachVendorScopingMock(prismaMock, txMock);

    auditMock = { log: jest.fn().mockResolvedValue({}) };
    warehousesMock = {
      listWarehouses: jest.fn(),
      createWarehouse: jest.fn(),
      updateWarehouse: jest.fn(),
      deleteWarehouse: jest.fn(),
    };
    transfersMock = {
      listTransfers: jest.fn(),
      getTransfer: jest.fn(),
      createTransfer: jest.fn(),
      dispatchTransfer: jest.fn(),
      completeTransfer: jest.fn(),
      cancelTransfer: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
        { provide: WarehousesService, useValue: warehousesMock },
        { provide: StockTransfersService, useValue: transfersMock },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
  });

  describe('adjustStock', () => {
    it('rejects when both delta and cycleCountTarget are provided', async () => {
      await expect(
        service.adjustStock('vendor-1', 'actor-1', {
          variantId: 'var-1',
          delta: 5,
          cycleCountTarget: 10,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when neither delta nor cycleCountTarget is provided', async () => {
      await expect(
        service.adjustStock('vendor-1', 'actor-1', { variantId: 'var-1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('applies positive delta adjustment and syncs aggregate stock', async () => {
      txMock.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'lvl-1',
            variantId: 'var-1',
            warehouseId: 'wh-1',
            onHand: 10,
            reserved: 2,
            incoming: 0,
            reorderPoint: 3,
          },
        ])
        .mockResolvedValueOnce([{ id: 'var-1' }]);
      txMock.inventoryLevel.findMany.mockResolvedValue([
        { variantId: 'var-1', onHand: 15, reserved: 2 },
      ]);

      const result = await service.adjustStock('vendor-1', 'actor-1', {
        variantId: 'var-1',
        delta: 5,
        note: 'Restock count',
      });

      expect(result).toEqual({
        success: true,
        movementId: 'mov-1',
        warehouseId: 'wh-1',
        onHand: 15,
        reserved: 2,
        available: 13,
        delta: 5,
        totalAvailable: 13,
      });
      expect(txMock.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            changeOnHand: 5,
            balanceAfter: 15,
            reason: StockMovementReason.correction,
            referenceType: StockMovementReferenceType.manual,
          }) as unknown,
        }),
      );
      expect(txMock.notification.createMany).not.toHaveBeenCalled();
    });

    it('applies negative delta and emits low_stock notification when available <= reorderPoint', async () => {
      txMock.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'lvl-1',
            variantId: 'var-1',
            warehouseId: 'wh-1',
            onHand: 10,
            reserved: 2,
            incoming: 0,
            reorderPoint: 5,
          },
        ])
        .mockResolvedValueOnce([{ id: 'var-1' }]);
      txMock.inventoryLevel.findMany.mockResolvedValue([
        { variantId: 'var-1', onHand: 6, reserved: 2 },
      ]);

      const result = await service.adjustStock('vendor-1', 'actor-1', {
        variantId: 'var-1',
        delta: -4,
      });

      expect(result.onHand).toBe(6);
      expect(result.available).toBe(4);
      expect(txMock.notification.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            userId: 'owner-1',
            type: NotificationType.low_stock,
          }),
        ],
      });
    });

    it('applies cycleCountTarget and emits out_of_stock notification when available reaches 0', async () => {
      txMock.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'lvl-1',
            variantId: 'var-1',
            warehouseId: 'wh-1',
            onHand: 8,
            reserved: 2,
            incoming: 0,
            reorderPoint: 3,
          },
        ])
        .mockResolvedValueOnce([{ id: 'var-1' }]);
      txMock.inventoryLevel.findMany.mockResolvedValue([
        { variantId: 'var-1', onHand: 2, reserved: 2 },
      ]);

      const result = await service.adjustStock('vendor-1', 'actor-1', {
        variantId: 'var-1',
        cycleCountTarget: 2,
      });

      expect(result.onHand).toBe(2);
      expect(result.delta).toBe(-6);
      expect(result.available).toBe(0);
      expect(txMock.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reason: StockMovementReason.cycle_count,
            referenceType: StockMovementReferenceType.cycle_count,
          }) as unknown,
        }),
      );
      expect(auditMock.log).toHaveBeenCalledWith(
        txMock,
        expect.objectContaining({ action: 'inventory.cycle_count' }),
      );
      expect(txMock.notification.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            userId: 'owner-1',
            type: NotificationType.out_of_stock,
          }),
        ],
      });
    });

    it('rejects stock underflow below 0', async () => {
      txMock.$queryRaw.mockResolvedValueOnce([
        {
          id: 'lvl-1',
          variantId: 'var-1',
          warehouseId: 'wh-1',
          onHand: 3,
          reserved: 0,
          incoming: 0,
          reorderPoint: 1,
        },
      ]);

      await expect(
        service.adjustStock('vendor-1', 'actor-1', {
          variantId: 'var-1',
          delta: -5,
        }),
      ).rejects.toThrow('Stock level cannot drop below 0');
      expect(txMock.inventoryLevel.update).not.toHaveBeenCalled();
    });

    it('rejects reducing onHand below reserved stock', async () => {
      txMock.$queryRaw.mockResolvedValueOnce([
        {
          id: 'lvl-1',
          variantId: 'var-1',
          warehouseId: 'wh-1',
          onHand: 10,
          reserved: 6,
          incoming: 0,
          reorderPoint: 2,
        },
      ]);

      await expect(
        service.adjustStock('vendor-1', 'actor-1', {
          variantId: 'var-1',
          delta: -5,
        }),
      ).rejects.toThrow('Cannot reduce onHand (5) below reserved stock (6)');
      expect(txMock.inventoryLevel.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when locked inventory row is missing', async () => {
      txMock.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.adjustStock('vendor-1', 'actor-1', {
          variantId: 'var-1',
          delta: 2,
        }),
      ).rejects.toThrow(new NotFoundException('Inventory level not found'));
    });
  });
});
