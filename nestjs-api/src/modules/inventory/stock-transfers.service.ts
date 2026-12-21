import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  StockMovementReason,
  StockMovementReferenceType,
  StockTransferStatus,
} from '@prisma/client';
import { buildPaginatedResponse } from '../../common/dto/pagination.dto';
import { syncVariantsAggregateStock } from '../../common/prisma/domain-helpers';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateStockTransferDto,
  StockTransfersQueryDto,
} from './dto/inventory.dto';

interface LockedInventoryLevelRow {
  id: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
  incoming: number;
  reorderPoint: number;
}

@Injectable()
export class StockTransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listTransfers(vendorId: string, query: StockTransfersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.StockTransferWhereInput = {
      vendorId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.stockTransfer.findMany({
        where,
        include: {
          fromWarehouse: { select: { id: true, code: true, name: true } },
          toWarehouse: { select: { id: true, code: true, name: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          items: {
            include: {
              variant: {
                select: {
                  id: true,
                  sku: true,
                  product: { select: { id: true, title: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.stockTransfer.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  }

  async getTransfer(vendorId: string, transferId: string) {
    const transfer = await this.prisma.stockTransfer.findFirst({
      where: { id: transferId, vendorId },
      include: {
        fromWarehouse: { select: { id: true, code: true, name: true } },
        toWarehouse: { select: { id: true, code: true, name: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                product: { select: { id: true, title: true } },
              },
            },
          },
        },
      },
    });
    if (!transfer) {
      throw new NotFoundException('Stock transfer not found');
    }
    return transfer;
  }

  async createTransfer(
    vendorId: string,
    actorId: string,
    dto: CreateStockTransferDto,
  ) {
    if (dto.fromWarehouseId === dto.toWarehouseId) {
      throw new BadRequestException(
        'Source and destination warehouses must be different',
      );
    }

    // Deduplicate variantIds by summing quantities
    const qtyByVariant = new Map<string, number>();
    for (const item of dto.items) {
      qtyByVariant.set(
        item.variantId,
        (qtyByVariant.get(item.variantId) ?? 0) + item.quantity,
      );
    }
    const variantIds = Array.from(qtyByVariant.keys());

    return this.prisma.$transaction(async (tx) => {
      const warehouses = await tx.warehouse.findMany({
        where: {
          vendorId,
          isActive: true,
          id: { in: [dto.fromWarehouseId, dto.toWarehouseId] },
        },
      });
      if (warehouses.length !== 2) {
        throw new NotFoundException(
          'Both source and destination warehouses must be active and belong to this vendor',
        );
      }

      const variants = await tx.productVariant.findMany({
        where: {
          id: { in: variantIds },
          product: { vendorId },
        },
        select: { id: true },
      });
      if (variants.length !== variantIds.length) {
        throw new NotFoundException(
          'One or more product variants do not belong to this vendor',
        );
      }

      const transfer = await tx.stockTransfer.create({
        data: {
          vendorId,
          fromWarehouseId: dto.fromWarehouseId,
          toWarehouseId: dto.toWarehouseId,
          notes: dto.notes,
          createdById: actorId,
          status: StockTransferStatus.draft,
          items: {
            create: Array.from(qtyByVariant.entries()).map(
              ([variantId, quantity]) => ({
                variantId,
                quantity,
              }),
            ),
          },
        },
        include: {
          fromWarehouse: { select: { id: true, code: true, name: true } },
          toWarehouse: { select: { id: true, code: true, name: true } },
          items: {
            include: {
              variant: { select: { id: true, sku: true } },
            },
          },
        },
      });

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'transfer.created',
        entityType: 'StockTransfer',
        entityId: transfer.id,
        after: {
          fromWarehouseId: transfer.fromWarehouseId,
          toWarehouseId: transfer.toWarehouseId,
          itemCount: transfer.items.length,
        },
      });

      return transfer;
    });
  }

  async dispatchTransfer(
    vendorId: string,
    transferId: string,
    actorId: string,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const transfer = await tx.stockTransfer.findFirst({
          where: { id: transferId, vendorId },
          include: { items: true },
        });
        if (!transfer) {
          throw new NotFoundException('Stock transfer not found');
        }
        if (transfer.status !== StockTransferStatus.draft) {
          throw new BadRequestException(
            `Cannot dispatch transfer in status "${transfer.status}"`,
          );
        }

        // Lock transfer row to prevent concurrent dispatches
        await tx.$queryRaw`
          SELECT id FROM "StockTransfer"
          WHERE id = ${transfer.id} AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;

        const freshTransfer = await tx.stockTransfer.findUniqueOrThrow({
          where: { id: transfer.id },
          include: { items: true },
        });
        if (freshTransfer.status !== StockTransferStatus.draft) {
          throw new BadRequestException(
            `Transfer is already in status "${freshTransfer.status}"`,
          );
        }

        // Fetch source inventory levels and lock in deterministic id ASC order
        const sourceLevels = await tx.inventoryLevel.findMany({
          where: {
            vendorId,
            warehouseId: freshTransfer.fromWarehouseId,
            variantId: { in: freshTransfer.items.map((i) => i.variantId) },
          },
          select: { id: true, variantId: true },
        });

        const levelIdByVariant = new Map<string, string>(
          sourceLevels.map((l) => [l.variantId, l.id]),
        );

        for (const item of freshTransfer.items) {
          if (!levelIdByVariant.has(item.variantId)) {
            throw new BadRequestException(
              `No stock record found in source warehouse for variant ${item.variantId}`,
            );
          }
        }

        const sortedIds = Array.from(levelIdByVariant.values()).sort();
        const lockedRows = await tx.$queryRaw<LockedInventoryLevelRow[]>`
          SELECT id, "variantId", "warehouseId", "onHand", "reserved", "incoming", "reorderPoint"
          FROM "InventoryLevel"
          WHERE id = ANY(${sortedIds})
            AND "vendorId" = ${vendorId}
          ORDER BY id ASC
          FOR UPDATE
        `;
        const lockedById = new Map(lockedRows.map((r) => [r.id, r]));

        for (const item of freshTransfer.items) {
          const levelId = levelIdByVariant.get(item.variantId)!;
          const locked = lockedById.get(levelId)!;
          const available = locked.onHand - locked.reserved;
          if (available < item.quantity) {
            throw new BadRequestException(
              `Insufficient available stock for variant ${item.variantId} in source warehouse (available: ${available}, requested: ${item.quantity})`,
            );
          }
        }

        const movementsData: Prisma.StockMovementCreateManyInput[] = [];
        for (const item of freshTransfer.items) {
          const levelId = levelIdByVariant.get(item.variantId)!;
          const locked = lockedById.get(levelId)!;
          const newOnHand = locked.onHand - item.quantity;

          await tx.inventoryLevel.update({
            where: { id: levelId },
            data: {
              onHand: newOnHand,
              version: { increment: 1 },
            },
          });

          await syncVariantsAggregateStock(tx, [item.variantId]);

          movementsData.push({
            vendorId,
            variantId: item.variantId,
            warehouseId: freshTransfer.fromWarehouseId,
            actorId,
            changeOnHand: -item.quantity,
            changeReserved: 0,
            balanceAfter: newOnHand,
            reason: StockMovementReason.transfer_out,
            referenceType: StockMovementReferenceType.transfer,
            referenceId: freshTransfer.id,
            note: `Dispatched transfer to warehouse ${freshTransfer.toWarehouseId}`,
          });
        }

        await tx.stockMovement.createMany({ data: movementsData });

        const updated = await tx.stockTransfer.update({
          where: { id: freshTransfer.id },
          data: {
            status: StockTransferStatus.in_transit,
            dispatchedAt: new Date(),
          },
          include: {
            fromWarehouse: { select: { id: true, code: true, name: true } },
            toWarehouse: { select: { id: true, code: true, name: true } },
            items: true,
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'transfer.dispatched',
          entityType: 'StockTransfer',
          entityId: updated.id,
          before: { status: StockTransferStatus.draft },
          after: { status: StockTransferStatus.in_transit },
        });

        return updated;
      }),
    );
  }

  async completeTransfer(
    vendorId: string,
    transferId: string,
    actorId: string,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.vendorTransaction(vendorId, async (tx) => {
        const transfer = await tx.stockTransfer.findFirst({
          where: { id: transferId, vendorId },
          include: { items: true },
        });
        if (!transfer) {
          throw new NotFoundException('Stock transfer not found');
        }

        await tx.$queryRaw`
          SELECT id FROM "StockTransfer"
          WHERE id = ${transfer.id} AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;

        const freshTransfer = await tx.stockTransfer.findUniqueOrThrow({
          where: { id: transfer.id },
          include: { items: true },
        });
        if (freshTransfer.status !== StockTransferStatus.in_transit) {
          throw new BadRequestException(
            `Cannot complete transfer in status "${freshTransfer.status}"`,
          );
        }

        // Ensure destination inventory levels exist
        const levelIdByVariant = new Map<string, string>();
        for (const item of freshTransfer.items) {
          const level = await tx.inventoryLevel.upsert({
            where: {
              variantId_warehouseId: {
                variantId: item.variantId,
                warehouseId: freshTransfer.toWarehouseId,
              },
            },
            update: {},
            create: {
              vendorId,
              variantId: item.variantId,
              warehouseId: freshTransfer.toWarehouseId,
              onHand: 0,
              reserved: 0,
              incoming: 0,
            },
          });
          levelIdByVariant.set(item.variantId, level.id);
        }

        const sortedIds = Array.from(levelIdByVariant.values()).sort();
        const lockedRows = await tx.$queryRaw<LockedInventoryLevelRow[]>`
          SELECT id, "variantId", "warehouseId", "onHand", "reserved", "incoming", "reorderPoint"
          FROM "InventoryLevel"
          WHERE id = ANY(${sortedIds})
            AND "vendorId" = ${vendorId}
          ORDER BY id ASC
          FOR UPDATE
        `;
        const lockedById = new Map(lockedRows.map((r) => [r.id, r]));

        const movementsData: Prisma.StockMovementCreateManyInput[] = [];
        for (const item of freshTransfer.items) {
          const levelId = levelIdByVariant.get(item.variantId)!;
          const locked = lockedById.get(levelId)!;
          const newOnHand = locked.onHand + item.quantity;

          await tx.inventoryLevel.update({
            where: { id: levelId },
            data: {
              onHand: newOnHand,
              version: { increment: 1 },
            },
          });

          await syncVariantsAggregateStock(tx, [item.variantId]);

          movementsData.push({
            vendorId,
            variantId: item.variantId,
            warehouseId: freshTransfer.toWarehouseId,
            actorId,
            changeOnHand: item.quantity,
            changeReserved: 0,
            balanceAfter: newOnHand,
            reason: StockMovementReason.transfer_in,
            referenceType: StockMovementReferenceType.transfer,
            referenceId: freshTransfer.id,
            note: `Completed transfer from warehouse ${freshTransfer.fromWarehouseId}`,
          });
        }

        await tx.stockMovement.createMany({ data: movementsData });

        const updated = await tx.stockTransfer.update({
          where: { id: freshTransfer.id },
          data: {
            status: StockTransferStatus.completed,
            completedAt: new Date(),
          },
          include: {
            fromWarehouse: { select: { id: true, code: true, name: true } },
            toWarehouse: { select: { id: true, code: true, name: true } },
            items: true,
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'transfer.completed',
          entityType: 'StockTransfer',
          entityId: updated.id,
          before: { status: StockTransferStatus.in_transit },
          after: { status: StockTransferStatus.completed },
        });

        return updated;
      }),
    );
  }

  async cancelTransfer(vendorId: string, transferId: string, actorId: string) {
    return this.prisma.withRetry(() =>
      this.prisma.vendorTransaction(vendorId, async (tx) => {
        const transfer = await tx.stockTransfer.findFirst({
          where: { id: transferId, vendorId },
          select: { id: true },
        });
        if (!transfer) {
          throw new NotFoundException('Stock transfer not found');
        }

        await tx.$queryRaw`
          SELECT id FROM "StockTransfer"
          WHERE id = ${transfer.id} AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;

        const freshTransfer = await tx.stockTransfer.findUniqueOrThrow({
          where: { id: transfer.id },
        });
        if (freshTransfer.status !== StockTransferStatus.draft) {
          throw new BadRequestException(
            `Only draft transfers can be cancelled (current status: "${freshTransfer.status}")`,
          );
        }

        const updated = await tx.stockTransfer.update({
          where: { id: freshTransfer.id },
          data: { status: StockTransferStatus.cancelled },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'transfer.cancelled',
          entityType: 'StockTransfer',
          entityId: updated.id,
          before: { status: freshTransfer.status },
          after: { status: StockTransferStatus.cancelled },
        });

        return updated;
      }),
    );
  }
}
