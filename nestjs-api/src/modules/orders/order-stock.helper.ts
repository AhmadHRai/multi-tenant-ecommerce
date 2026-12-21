import { BadRequestException, Injectable } from '@nestjs/common';
import {
  OrderStatus,
  StockMovementReason,
  StockMovementReferenceType,
} from '@prisma/client';
import { syncVariantsAggregateStock } from '../../common/prisma/domain-helpers';
import { PrismaDbClient } from '../../common/prisma/prisma.service';

interface LockedInventoryRow {
  id: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
}

interface ItemLevelPair {
  variantId: string;
  sku: string;
  warehouseId: string;
  levelId: string;
  quantity: number;
}

export const PRE_SHIP_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  OrderStatus.pending,
  OrderStatus.confirmed,
  OrderStatus.processing,
  OrderStatus.packed,
]);

@Injectable()
export class OrderStockHelper {
  async resolveWarehouseIdForItem(
    tx: PrismaDbClient,
    vendorId: string,
    itemWarehouseId: string | null,
  ): Promise<string | null> {
    if (itemWarehouseId) return itemWarehouseId;
    const defaultWh = await tx.warehouse.findFirst({
      where: { vendorId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      select: { id: true },
    });
    return defaultWh?.id ?? null;
  }

  private async collectItemLevelPairs(
    tx: PrismaDbClient,
    vendorId: string,
    orderId: string,
    upsertMissingLevel: boolean,
    fallbackWarehouseId?: string | null,
  ): Promise<ItemLevelPair[]> {
    const items = await tx.orderItem.findMany({
      where: { orderId },
      include: { variant: { select: { trackInventory: true, sku: true } } },
    });

    const pairs: ItemLevelPair[] = [];
    for (const item of items) {
      if (!item.variant.trackInventory) continue;
      const whId = await this.resolveWarehouseIdForItem(
        tx,
        vendorId,
        item.warehouseId ?? fallbackWarehouseId ?? null,
      );
      if (!whId) continue;

      const level = upsertMissingLevel
        ? await tx.inventoryLevel.upsert({
            where: {
              variantId_warehouseId: {
                variantId: item.productVariantId,
                warehouseId: whId,
              },
            },
            update: {},
            create: {
              vendorId,
              variantId: item.productVariantId,
              warehouseId: whId,
              onHand: 0,
              reserved: 0,
              incoming: 0,
            },
            select: { id: true },
          })
        : await tx.inventoryLevel.findUnique({
            where: {
              variantId_warehouseId: {
                variantId: item.productVariantId,
                warehouseId: whId,
              },
            },
            select: { id: true },
          });

      if (level) {
        pairs.push({
          variantId: item.productVariantId,
          sku: item.variant.sku,
          warehouseId: whId,
          levelId: level.id,
          quantity: item.quantity,
        });
      }
    }
    return pairs;
  }

  private async lockInventoryLevels(
    tx: PrismaDbClient,
    vendorId: string,
    pairs: ItemLevelPair[],
  ): Promise<Map<string, LockedInventoryRow>> {
    const sortedLevelIds = Array.from(
      new Set(pairs.map((p) => p.levelId)),
    ).sort();
    if (sortedLevelIds.length === 0) {
      return new Map();
    }
    const lockedRows = await tx.$queryRaw<LockedInventoryRow[]>`
      SELECT id, "variantId", "warehouseId", "onHand", "reserved"
      FROM "InventoryLevel"
      WHERE id = ANY(${sortedLevelIds}::text[])
        AND "vendorId" = ${vendorId}
      ORDER BY id ASC
      FOR UPDATE
    `;
    return new Map(lockedRows.map((r) => [r.id, { ...r }]));
  }

  async releaseReservedStock(
    tx: PrismaDbClient,
    vendorId: string,
    orderId: string,
    actorId: string,
    note: string,
  ): Promise<void> {
    const pairs = await this.collectItemLevelPairs(tx, vendorId, orderId, true);
    const lockedMap = await this.lockInventoryLevels(tx, vendorId, pairs);
    if (lockedMap.size === 0) {
      return;
    }

    for (const pair of pairs) {
      const locked = lockedMap.get(pair.levelId);
      if (!locked) continue;

      if (locked.reserved < pair.quantity) {
        throw new BadRequestException(
          `Reserved stock mismatch for SKU "${pair.sku}": reserved=${locked.reserved}, required=${pair.quantity}`,
        );
      }

      const newReserved = locked.reserved - pair.quantity;
      locked.reserved = newReserved;

      await tx.inventoryLevel.update({
        where: { id: locked.id },
        data: {
          reserved: newReserved,
          version: { increment: 1 },
        },
      });

      await tx.stockMovement.create({
        data: {
          vendorId,
          variantId: pair.variantId,
          warehouseId: pair.warehouseId,
          actorId,
          changeOnHand: 0,
          changeReserved: -pair.quantity,
          balanceAfter: locked.onHand,
          reason: StockMovementReason.order_cancel_release,
          referenceType: StockMovementReferenceType.order,
          referenceId: orderId,
          note,
        },
      });
    }

    await syncVariantsAggregateStock(
      tx,
      pairs.map((p) => p.variantId),
    );
  }

  async deductShippedInventory(
    tx: PrismaDbClient,
    params: {
      vendorId: string;
      orderId: string;
      actorId: string;
      upsertMissingLevel: boolean;
      fallbackWarehouseId?: string | null;
      note: string;
    },
  ): Promise<void> {
    const pairs = await this.collectItemLevelPairs(
      tx,
      params.vendorId,
      params.orderId,
      params.upsertMissingLevel,
      params.fallbackWarehouseId,
    );
    const lockedMap = await this.lockInventoryLevels(
      tx,
      params.vendorId,
      pairs,
    );
    if (lockedMap.size === 0) {
      return;
    }

    for (const pair of pairs) {
      const locked = lockedMap.get(pair.levelId);
      if (!locked) continue;

      if (locked.onHand < pair.quantity || locked.reserved < pair.quantity) {
        throw new BadRequestException(
          `Inventory mismatch for SKU "${pair.sku}": onHand=${locked.onHand}, reserved=${locked.reserved}, required=${pair.quantity}`,
        );
      }

      const newOnHand = locked.onHand - pair.quantity;
      const newReserved = locked.reserved - pair.quantity;
      locked.onHand = newOnHand;
      locked.reserved = newReserved;

      await tx.inventoryLevel.update({
        where: { id: locked.id },
        data: {
          onHand: newOnHand,
          reserved: newReserved,
          version: { increment: 1 },
        },
      });

      await tx.stockMovement.create({
        data: {
          vendorId: params.vendorId,
          variantId: pair.variantId,
          warehouseId: pair.warehouseId,
          actorId: params.actorId,
          changeOnHand: -pair.quantity,
          changeReserved: -pair.quantity,
          balanceAfter: newOnHand,
          reason: StockMovementReason.order_ship,
          referenceType: StockMovementReferenceType.order,
          referenceId: params.orderId,
          note: params.note,
        },
      });
    }

    await syncVariantsAggregateStock(
      tx,
      pairs.map((p) => p.variantId),
    );
  }

  async restockReturnedInventory(
    tx: PrismaDbClient,
    params: {
      vendorId: string;
      orderId: string;
      actorId: string;
      note: string;
    },
  ): Promise<void> {
    const pairs = await this.collectItemLevelPairs(
      tx,
      params.vendorId,
      params.orderId,
      true,
    );
    const lockedMap = await this.lockInventoryLevels(
      tx,
      params.vendorId,
      pairs,
    );
    if (lockedMap.size === 0) {
      return;
    }

    for (const pair of pairs) {
      const locked = lockedMap.get(pair.levelId);
      if (!locked) continue;

      const newOnHand = locked.onHand + pair.quantity;
      locked.onHand = newOnHand;

      await tx.inventoryLevel.update({
        where: { id: locked.id },
        data: {
          onHand: newOnHand,
          version: { increment: 1 },
        },
      });

      await tx.stockMovement.create({
        data: {
          vendorId: params.vendorId,
          variantId: pair.variantId,
          warehouseId: pair.warehouseId,
          actorId: params.actorId,
          changeOnHand: pair.quantity,
          changeReserved: 0,
          balanceAfter: newOnHand,
          reason: StockMovementReason.return_restock,
          referenceType: StockMovementReferenceType.order,
          referenceId: params.orderId,
          note: params.note,
        },
      });
    }

    await syncVariantsAggregateStock(
      tx,
      pairs.map((p) => p.variantId),
    );
  }

  async applyOrderStatusInventoryEffects(
    tx: PrismaDbClient,
    params: {
      vendorId: string;
      orderId: string;
      actorId: string;
      previousStatus: OrderStatus;
      newStatus: OrderStatus;
      restock: boolean;
    },
  ): Promise<void> {
    const isDirectShip =
      params.newStatus === OrderStatus.shipped &&
      PRE_SHIP_ORDER_STATUSES.has(params.previousStatus);
    const isCancelRelease =
      params.newStatus === OrderStatus.cancelled &&
      PRE_SHIP_ORDER_STATUSES.has(params.previousStatus);
    const isReturnRestock =
      params.newStatus === OrderStatus.return_approved && params.restock;

    if (isCancelRelease) {
      await this.releaseReservedStock(
        tx,
        params.vendorId,
        params.orderId,
        params.actorId,
        `Released reservation due to order cancellation (${params.orderId})`,
      );
    } else if (isDirectShip) {
      await this.deductShippedInventory(tx, {
        vendorId: params.vendorId,
        orderId: params.orderId,
        actorId: params.actorId,
        upsertMissingLevel: true,
        note: `Order ${params.orderId} marked shipped`,
      });
    } else if (isReturnRestock) {
      await this.restockReturnedInventory(tx, {
        vendorId: params.vendorId,
        orderId: params.orderId,
        actorId: params.actorId,
        note: `Restocked from approved return (${params.orderId})`,
      });
    }
  }
}
