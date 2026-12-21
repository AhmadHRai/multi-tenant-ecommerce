import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  PurchaseOrderStatus,
  StockMovementReason,
  StockMovementReferenceType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { InventoryService } from '../inventory/inventory.service';
import { ReceivePurchaseOrderDto } from './dto/purchasing.dto';

interface LockedInventoryLevelRow {
  id: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
  incoming: number;
}

@Injectable()
export class PurchaseOrderReceivingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly inventoryService: InventoryService,
  ) {}

  async receivePurchaseOrder(
    vendorId: string,
    poId: string,
    actorId: string,
    dto: ReceivePurchaseOrderDto,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.vendorTransaction(vendorId, async (tx) => {
        const po = await tx.purchaseOrder.findFirst({
          where: { id: poId, vendorId },
          include: { items: true },
        });
        if (!po) {
          throw new NotFoundException('Purchase order not found');
        }

        // Lock PO row first
        await tx.$queryRaw`
          SELECT id FROM "PurchaseOrder"
          WHERE id = ${po.id} AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;

        const freshPo = await tx.purchaseOrder.findUniqueOrThrow({
          where: { id: po.id },
          include: { items: true },
        });

        if (
          freshPo.status !== PurchaseOrderStatus.ordered &&
          freshPo.status !== PurchaseOrderStatus.partially_received
        ) {
          throw new BadRequestException(
            `Cannot receive purchase order in status "${freshPo.status}"`,
          );
        }

        // Build receipt plan: { poItem, qtyToReceive }
        const receiptPlan: {
          poItem: (typeof freshPo.items)[number];
          qtyToReceive: number;
        }[] = [];

        if (!dto.items || dto.items.length === 0) {
          // Receive all remaining quantities
          for (const item of freshPo.items) {
            const remaining = item.quantityOrdered - item.quantityReceived;
            if (remaining > 0) {
              receiptPlan.push({ poItem: item, qtyToReceive: remaining });
            }
          }
          if (receiptPlan.length === 0) {
            throw new BadRequestException(
              'All items on this purchase order have already been received',
            );
          }
        } else {
          const seenItemIds = new Set<string>();
          for (const input of dto.items) {
            const matched = input.purchaseOrderItemId
              ? freshPo.items.find((i) => i.id === input.purchaseOrderItemId)
              : input.variantId
                ? freshPo.items.find((i) => i.variantId === input.variantId)
                : undefined;

            if (!matched) {
              throw new NotFoundException(
                `Purchase order item not found for ${input.purchaseOrderItemId ?? input.variantId ?? 'unknown'}`,
              );
            }
            if (seenItemIds.has(matched.id)) {
              throw new BadRequestException(
                `Duplicate line item ${matched.id} in receive payload`,
              );
            }
            seenItemIds.add(matched.id);

            const remaining =
              matched.quantityOrdered - matched.quantityReceived;
            if (input.quantityReceived > remaining) {
              throw new BadRequestException(
                `Cannot receive ${input.quantityReceived} units for item ${matched.id}; only ${remaining} remaining`,
              );
            }
            receiptPlan.push({
              poItem: matched,
              qtyToReceive: input.quantityReceived,
            });
          }
        }

        const affectedVariantIds = Array.from(
          new Set(receiptPlan.map((r) => r.poItem.variantId)),
        );

        // Ensure destination InventoryLevel rows exist for every affected variant
        const destLevelIdByVariant = new Map<string, string>();
        for (const variantId of affectedVariantIds) {
          const level = await tx.inventoryLevel.upsert({
            where: {
              variantId_warehouseId: {
                variantId,
                warehouseId: freshPo.warehouseId,
              },
            },
            update: {},
            create: {
              vendorId,
              variantId,
              warehouseId: freshPo.warehouseId,
              onHand: 0,
              reserved: 0,
              incoming: 0,
            },
          });
          destLevelIdByVariant.set(variantId, level.id);
        }

        // Lock ALL InventoryLevel rows for affected variants in deterministic id ASC order
        // so weighted-average costPrice calculation sees a consistent total onHand across warehouses
        const allVariantLevels = await tx.inventoryLevel.findMany({
          where: { variantId: { in: affectedVariantIds } },
          select: { id: true },
        });
        const sortedLevelIds = allVariantLevels.map((l) => l.id).sort();

        const lockedLevels = await tx.$queryRaw<LockedInventoryLevelRow[]>`
          SELECT id, "variantId", "warehouseId", "onHand", "reserved", "incoming"
          FROM "InventoryLevel"
          WHERE id = ANY(${sortedLevelIds})
            AND "vendorId" = ${vendorId}
          ORDER BY id ASC
          FOR UPDATE
        `;

        const lockedById = new Map(lockedLevels.map((r) => [r.id, r]));
        const totalOnHandByVariant = new Map<string, number>();
        for (const row of lockedLevels) {
          totalOnHandByVariant.set(
            row.variantId,
            (totalOnHandByVariant.get(row.variantId) ?? 0) + row.onHand,
          );
        }

        // Load current costPrice for affected variants
        const variants = await tx.productVariant.findMany({
          where: { id: { in: affectedVariantIds } },
          select: { id: true, costPrice: true },
        });
        const currentCostByVariant = new Map<string, Prisma.Decimal>(
          variants.map((v) => [v.id, v.costPrice]),
        );

        const movementsData: Prisma.StockMovementCreateManyInput[] = [];
        const updatedReceivedByItemId = new Map<string, number>(
          freshPo.items.map((i) => [i.id, i.quantityReceived]),
        );

        for (const { poItem, qtyToReceive } of receiptPlan) {
          const destLevelId = destLevelIdByVariant.get(poItem.variantId)!;
          const destLevel = lockedById.get(destLevelId)!;

          const existingTotalOnHand =
            totalOnHandByVariant.get(poItem.variantId) ?? 0;
          const oldCost =
            currentCostByVariant.get(poItem.variantId) ?? new Prisma.Decimal(0);

          // Weighted-average costPrice calculation
          const existingUnitsDec = new Prisma.Decimal(existingTotalOnHand);
          const receivedUnitsDec = new Prisma.Decimal(qtyToReceive);
          const newTotalUnitsDec = existingUnitsDec.add(receivedUnitsDec);

          const newCostPrice =
            existingTotalOnHand > 0
              ? existingUnitsDec
                  .mul(oldCost)
                  .add(receivedUnitsDec.mul(poItem.unitCost))
                  .div(newTotalUnitsDec)
                  .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
              : poItem.unitCost.toDecimalPlaces(
                  2,
                  Prisma.Decimal.ROUND_HALF_UP,
                );

          // Update running totals in memory (in case multiple PO lines reference same variant)
          totalOnHandByVariant.set(
            poItem.variantId,
            existingTotalOnHand + qtyToReceive,
          );
          currentCostByVariant.set(poItem.variantId, newCostPrice);

          const newOnHand = destLevel.onHand + qtyToReceive;
          const newIncoming = Math.max(0, destLevel.incoming - qtyToReceive);
          destLevel.onHand = newOnHand;
          destLevel.incoming = newIncoming;

          await tx.inventoryLevel.update({
            where: { id: destLevelId },
            data: {
              onHand: newOnHand,
              incoming: newIncoming,
              version: { increment: 1 },
            },
          });

          const newItemQtyReceived = poItem.quantityReceived + qtyToReceive;
          updatedReceivedByItemId.set(poItem.id, newItemQtyReceived);

          await tx.purchaseOrderItem.update({
            where: { id: poItem.id },
            data: { quantityReceived: newItemQtyReceived },
          });

          await tx.productVariant.update({
            where: { id: poItem.variantId },
            data: { costPrice: newCostPrice },
          });

          movementsData.push({
            vendorId,
            variantId: poItem.variantId,
            warehouseId: freshPo.warehouseId,
            actorId,
            changeOnHand: qtyToReceive,
            changeReserved: 0,
            balanceAfter: newOnHand,
            unitCost: poItem.unitCost,
            reason: StockMovementReason.po_receive,
            referenceType: StockMovementReferenceType.purchase_order,
            referenceId: freshPo.id,
            note:
              dto.note ??
              `Received ${qtyToReceive} units from PO ${freshPo.poNumber}`,
          });
        }

        // Sync aggregate available stock on each affected variant
        for (const variantId of affectedVariantIds) {
          await this.inventoryService.syncVariantAggregateStock(tx, variantId);
        }

        await tx.stockMovement.createMany({ data: movementsData });

        // Determine new PO status
        const allFullyReceived = freshPo.items.every(
          (item) =>
            (updatedReceivedByItemId.get(item.id) ?? item.quantityReceived) >=
            item.quantityOrdered,
        );
        const newStatus = allFullyReceived
          ? PurchaseOrderStatus.received
          : PurchaseOrderStatus.partially_received;

        const updatedPo = await tx.purchaseOrder.update({
          where: { id: freshPo.id },
          data: {
            status: newStatus,
            receivedAt: allFullyReceived ? new Date() : freshPo.receivedAt,
          },
          include: {
            supplier: { select: { id: true, name: true } },
            warehouse: { select: { id: true, code: true, name: true } },
            items: {
              include: {
                variant: {
                  select: { id: true, sku: true, costPrice: true, stock: true },
                },
              },
            },
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'purchase_order.received',
          entityType: 'PurchaseOrder',
          entityId: updatedPo.id,
          before: { status: freshPo.status },
          after: {
            status: updatedPo.status,
            receivedItems: receiptPlan.map((r) => ({
              purchaseOrderItemId: r.poItem.id,
              variantId: r.poItem.variantId,
              quantityReceived: r.qtyToReceive,
            })),
          },
        });

        return updatedPo;
      }),
    );
  }
}
