import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  Prisma,
  StockMovementReason,
  StockMovementReferenceType,
  VendorMemberStatus,
} from '@prisma/client';
import {
  PrismaDbClient,
  PrismaService,
} from '../../common/prisma/prisma.service';
import { syncVariantsAggregateStock } from '../../common/prisma/domain-helpers';
import { AuditService } from '../audit/audit.service';
import {
  buildPaginatedResponse,
  PaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import {
  AdjustStockDto,
  CreateStockTransferDto,
  CreateWarehouseDto,
  InventoryLevelsQueryDto,
  StockMovementsQueryDto,
  StockTransfersQueryDto,
  UpdateWarehouseDto,
} from './dto/inventory.dto';
import { WarehousesService } from './warehouses.service';
import { StockTransfersService } from './stock-transfers.service';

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
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly warehouses: WarehousesService,
    private readonly transfers: StockTransfersService,
  ) {}

  async syncVariantAggregateStock(
    tx: PrismaDbClient,
    variantId: string,
  ): Promise<number> {
    const synced = await syncVariantsAggregateStock(tx, [variantId]);
    return synced.get(variantId) ?? 0;
  }

  // =========================================================================
  // WAREHOUSES DELEGATION (backward-compatible facade)
  // =========================================================================

  listWarehouses(vendorId: string, query: PaginationQueryDto = {}) {
    return this.warehouses.listWarehouses(vendorId, query);
  }

  createWarehouse(vendorId: string, actorId: string, dto: CreateWarehouseDto) {
    return this.warehouses.createWarehouse(vendorId, actorId, dto);
  }

  updateWarehouse(
    vendorId: string,
    warehouseId: string,
    actorId: string,
    dto: UpdateWarehouseDto,
  ) {
    return this.warehouses.updateWarehouse(vendorId, warehouseId, actorId, dto);
  }

  deleteWarehouse(vendorId: string, warehouseId: string, actorId: string) {
    return this.warehouses.deleteWarehouse(vendorId, warehouseId, actorId);
  }

  // =========================================================================
  // INVENTORY LEVELS
  // =========================================================================

  async getInventoryLevels(
    vendorId: string,
    query: InventoryLevelsQueryDto,
  ): Promise<
    PaginatedResponse<{
      id: string;
      vendorId: string;
      variantId: string;
      warehouseId: string;
      onHand: number;
      reserved: number;
      available: number;
      incoming: number;
      reorderPoint: number;
      reorderQty: number;
      valuation: number;
      isLowStock: boolean;
      warehouse: { id: string; code: string; name: string; isActive: boolean };
      variant: {
        id: string;
        sku: string;
        barcode: string | null;
        price: Prisma.Decimal;
        costPrice: Prisma.Decimal;
        product: { id: string; title: string; status: string };
      };
    }>
  > {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    if (query.lowStockOnly) {
      const whClause = query.warehouseId
        ? Prisma.sql`AND il."warehouseId" = ${query.warehouseId}`
        : Prisma.empty;
      const searchClause = search
        ? Prisma.sql`AND (pv."sku" ILIKE ${`%${search}%`} OR pv."barcode" ILIKE ${`%${search}%`} OR p."title" ILIKE ${`%${search}%`})`
        : Prisma.empty;

      const [lowStockRows, countRows] = await Promise.all([
        this.prisma.$queryRaw<{ id: string }[]>`
          SELECT il."id"
          FROM "InventoryLevel" il
          INNER JOIN "Warehouse" w ON w."id" = il."warehouseId"
          INNER JOIN "ProductVariant" pv ON pv."id" = il."variantId"
          INNER JOIN "Product" p ON p."id" = pv."productId"
          WHERE il."vendorId" = ${vendorId}
            AND w."isActive" = true
            AND (il."onHand" - il."reserved") <= il."reorderPoint"
            ${whClause}
            ${searchClause}
          ORDER BY (il."onHand" - il."reserved") ASC, il."updatedAt" DESC, il."id" ASC
          LIMIT ${limit}
          OFFSET ${skip}
        `,
        this.prisma.$queryRaw<{ total: bigint }[]>`
          SELECT COUNT(*)::bigint AS "total"
          FROM "InventoryLevel" il
          INNER JOIN "Warehouse" w ON w."id" = il."warehouseId"
          INNER JOIN "ProductVariant" pv ON pv."id" = il."variantId"
          INNER JOIN "Product" p ON p."id" = pv."productId"
          WHERE il."vendorId" = ${vendorId}
            AND w."isActive" = true
            AND (il."onHand" - il."reserved") <= il."reorderPoint"
            ${whClause}
            ${searchClause}
        `,
      ]);

      const total = Number(countRows[0]?.total ?? 0n);
      const pagedIds = lowStockRows.map((r) => r.id);
      if (pagedIds.length === 0) {
        return buildPaginatedResponse([], total, page, limit);
      }

      const rows = await this.prisma.inventoryLevel.findMany({
        where: { id: { in: pagedIds } },
        include: {
          warehouse: {
            select: { id: true, code: true, name: true, isActive: true },
          },
          variant: {
            select: {
              id: true,
              sku: true,
              barcode: true,
              price: true,
              costPrice: true,
              product: { select: { id: true, title: true, status: true } },
            },
          },
        },
      });

      const byId = new Map(rows.map((r) => [r.id, r]));
      const ordered = pagedIds
        .map((id) => byId.get(id))
        .filter((r): r is NonNullable<typeof r> => r !== undefined)
        .map((row) => {
          const available = row.onHand - row.reserved;
          const costNum = Number(row.variant.costPrice);
          const valuation = Number((row.onHand * costNum).toFixed(2));
          return {
            id: row.id,
            vendorId: row.vendorId,
            variantId: row.variantId,
            warehouseId: row.warehouseId,
            onHand: row.onHand,
            reserved: row.reserved,
            available,
            incoming: row.incoming,
            reorderPoint: row.reorderPoint,
            reorderQty: row.reorderQty,
            valuation,
            isLowStock: available <= row.reorderPoint,
            warehouse: row.warehouse,
            variant: row.variant,
          };
        });

      return buildPaginatedResponse(ordered, total, page, limit);
    }

    const where: Prisma.InventoryLevelWhereInput = {
      vendorId,
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(search
        ? {
            variant: {
              OR: [
                { sku: { contains: search, mode: 'insensitive' } },
                { barcode: { contains: search, mode: 'insensitive' } },
                {
                  product: {
                    title: { contains: search, mode: 'insensitive' },
                  },
                },
              ],
            },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.inventoryLevel.findMany({
        where,
        include: {
          warehouse: {
            select: { id: true, code: true, name: true, isActive: true },
          },
          variant: {
            select: {
              id: true,
              sku: true,
              barcode: true,
              price: true,
              costPrice: true,
              product: { select: { id: true, title: true, status: true } },
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.inventoryLevel.count({ where }),
    ]);

    const data = rows.map((row) => {
      const available = row.onHand - row.reserved;
      const costNum = Number(row.variant.costPrice);
      const valuation = Number((row.onHand * costNum).toFixed(2));
      return {
        id: row.id,
        vendorId: row.vendorId,
        variantId: row.variantId,
        warehouseId: row.warehouseId,
        onHand: row.onHand,
        reserved: row.reserved,
        available,
        incoming: row.incoming,
        reorderPoint: row.reorderPoint,
        reorderQty: row.reorderQty,
        valuation,
        isLowStock: available <= row.reorderPoint,
        warehouse: row.warehouse,
        variant: row.variant,
      };
    });

    return buildPaginatedResponse(data, total, page, limit);
  }

  // =========================================================================
  // ADJUSTMENTS & CYCLE COUNTS
  // =========================================================================

  async adjustStock(vendorId: string, actorId: string, dto: AdjustStockDto) {
    const resolvedDelta = dto.delta ?? dto.change;
    const isCycleCount = dto.cycleCountTarget !== undefined;

    if (isCycleCount && resolvedDelta !== undefined) {
      throw new BadRequestException(
        'Provide either delta (or change) OR cycleCountTarget, not both',
      );
    }
    if (!isCycleCount && resolvedDelta === undefined) {
      throw new BadRequestException(
        'Either delta or cycleCountTarget is required',
      );
    }

    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id: dto.variantId,
        product: { vendorId },
      },
      include: { product: true },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found for this vendor');
    }

    return this.prisma.withRetry(() =>
      this.prisma.vendorTransaction(vendorId, async (tx) => {
        const warehouse = dto.warehouseId
          ? await tx.warehouse.findFirst({
              where: { id: dto.warehouseId, vendorId, isActive: true },
            })
          : await tx.warehouse.findFirst({
              where: { vendorId, isActive: true },
              orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
            });

        if (!warehouse) {
          throw new NotFoundException('Active warehouse not found for vendor');
        }

        const level = await tx.inventoryLevel.upsert({
          where: {
            variantId_warehouseId: {
              variantId: dto.variantId,
              warehouseId: warehouse.id,
            },
          },
          update: {},
          create: {
            vendorId,
            variantId: dto.variantId,
            warehouseId: warehouse.id,
            onHand: 0,
            reserved: 0,
            incoming: 0,
          },
        });

        const lockedRows = await tx.$queryRaw<LockedInventoryLevelRow[]>`
          SELECT id, "variantId", "warehouseId", "onHand", "reserved", "incoming", "reorderPoint"
          FROM "InventoryLevel"
          WHERE id = ${level.id}
            AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;

        const locked = lockedRows[0];
        if (!locked) {
          throw new NotFoundException('Inventory level not found');
        }
        const newOnHand = isCycleCount
          ? (dto.cycleCountTarget as number)
          : locked.onHand + (resolvedDelta as number);
        const effectiveDelta = newOnHand - locked.onHand;

        if (newOnHand < 0) {
          throw new BadRequestException('Stock level cannot drop below 0');
        }
        if (newOnHand < locked.reserved) {
          throw new BadRequestException(
            `Cannot reduce onHand (${newOnHand}) below reserved stock (${locked.reserved})`,
          );
        }

        const newReorderPoint = dto.reorderPoint ?? locked.reorderPoint;

        await tx.inventoryLevel.update({
          where: { id: locked.id },
          data: {
            onHand: newOnHand,
            reorderPoint: dto.reorderPoint ?? undefined,
            reorderQty: dto.reorderQty ?? undefined,
            version: { increment: 1 },
          },
        });

        const totalAvailable = await this.syncVariantAggregateStock(
          tx,
          dto.variantId,
        );

        const reason =
          dto.reason ??
          (isCycleCount
            ? StockMovementReason.cycle_count
            : StockMovementReason.correction);
        const referenceType = isCycleCount
          ? StockMovementReferenceType.cycle_count
          : StockMovementReferenceType.manual;

        const movement = await tx.stockMovement.create({
          data: {
            vendorId,
            variantId: dto.variantId,
            warehouseId: warehouse.id,
            actorId,
            changeOnHand: effectiveDelta,
            changeReserved: 0,
            balanceAfter: newOnHand,
            unitCost: variant.costPrice,
            reason,
            referenceType,
            note: dto.note,
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: isCycleCount ? 'inventory.cycle_count' : 'inventory.adjusted',
          entityType: 'InventoryLevel',
          entityId: locked.id,
          before: { onHand: locked.onHand, reserved: locked.reserved },
          after: {
            onHand: newOnHand,
            reserved: locked.reserved,
            delta: effectiveDelta,
            reason,
          },
        });

        const availableAtWh = newOnHand - locked.reserved;
        if (availableAtWh === 0 || availableAtWh <= newReorderPoint) {
          const type =
            availableAtWh === 0
              ? NotificationType.out_of_stock
              : NotificationType.low_stock;
          const msg =
            availableAtWh === 0
              ? `Product variant "${variant.sku}" is out of stock in ${warehouse.code}.`
              : `Product variant "${variant.sku}" is low on stock (${availableAtWh} available in ${warehouse.code}).`;

          const vendorMembers = await tx.vendorMember.findMany({
            where: { vendorId, status: VendorMemberStatus.active },
            select: { userId: true },
          });

          if (vendorMembers.length > 0) {
            await tx.notification.createMany({
              data: vendorMembers.map((member) => ({
                userId: member.userId,
                type,
                message: msg,
                link: '/dashboard/inventory',
              })),
            });
          }
        }

        return {
          success: true,
          movementId: movement.id,
          warehouseId: warehouse.id,
          onHand: newOnHand,
          reserved: locked.reserved,
          available: availableAtWh,
          delta: effectiveDelta,
          totalAvailable,
        };
      }),
    );
  }

  // =========================================================================
  // MOVEMENTS LEDGER
  // =========================================================================

  async getMovementsLedger(vendorId: string, query: StockMovementsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const createdAt: Prisma.DateTimeFilter = {};
    if (query.from) createdAt.gte = new Date(query.from);
    if (query.to) createdAt.lte = new Date(query.to);

    const where: Prisma.StockMovementWhereInput = {
      vendorId,
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(query.variantId ? { variantId: query.variantId } : {}),
      ...(query.reason ? { reason: query.reason } : {}),
      ...(query.from || query.to ? { createdAt } : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
          variant: {
            select: {
              id: true,
              sku: true,
              product: { select: { id: true, title: true } },
            },
          },
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  }

  async getStockMovements(
    vendorId: string,
    variantId: string,
    query?: PaginationQueryDto,
  ) {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id: variantId,
        product: { vendorId },
      },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found for this vendor');
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.StockMovementWhereInput = { vendorId, variantId };
    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  }

  // =========================================================================
  // STOCK TRANSFERS DELEGATION (backward-compatible facade)
  // =========================================================================

  listTransfers(vendorId: string, query: StockTransfersQueryDto) {
    return this.transfers.listTransfers(vendorId, query);
  }

  getTransfer(vendorId: string, transferId: string) {
    return this.transfers.getTransfer(vendorId, transferId);
  }

  createTransfer(
    vendorId: string,
    actorId: string,
    dto: CreateStockTransferDto,
  ) {
    return this.transfers.createTransfer(vendorId, actorId, dto);
  }

  dispatchTransfer(vendorId: string, transferId: string, actorId: string) {
    return this.transfers.dispatchTransfer(vendorId, transferId, actorId);
  }

  completeTransfer(vendorId: string, transferId: string, actorId: string) {
    return this.transfers.completeTransfer(vendorId, transferId, actorId);
  }

  cancelTransfer(vendorId: string, transferId: string, actorId: string) {
    return this.transfers.cancelTransfer(vendorId, transferId, actorId);
  }
}
