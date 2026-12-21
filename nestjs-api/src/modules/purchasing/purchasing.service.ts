import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SuppliersService } from './suppliers.service';
import { PurchaseOrderReceivingService } from './purchase-order-receiving.service';
import { buildPaginatedResponse } from '../../common/dto/pagination.dto';
import {
  CreatePurchaseOrderDto,
  CreateSupplierDto,
  PurchaseOrderItemInputDto,
  PurchaseOrdersQueryDto,
  ReceivePurchaseOrderDto,
  SuppliersQueryDto,
  UpdatePurchaseOrderDto,
  UpdateSupplierDto,
} from './dto/purchasing.dto';

interface LockedInventoryLevelRow {
  id: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
  incoming: number;
}

function generatePoNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PO-${y}${m}${d}-${suffix}`;
}

function computeTotalCost(items: PurchaseOrderItemInputDto[]): Prisma.Decimal {
  return items.reduce(
    (sum, item) =>
      sum.add(new Prisma.Decimal(item.unitCost).mul(item.quantityOrdered)),
    new Prisma.Decimal(0),
  );
}

@Injectable()
export class PurchasingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly suppliersService: SuppliersService,
    private readonly receivingService: PurchaseOrderReceivingService,
  ) {}

  // =========================================================================
  // SUPPLIERS CRUD (DELEGATED)
  // =========================================================================

  listSuppliers(vendorId: string, query: SuppliersQueryDto) {
    return this.suppliersService.listSuppliers(vendorId, query);
  }

  createSupplier(vendorId: string, actorId: string, dto: CreateSupplierDto) {
    return this.suppliersService.createSupplier(vendorId, actorId, dto);
  }

  updateSupplier(
    vendorId: string,
    supplierId: string,
    actorId: string,
    dto: UpdateSupplierDto,
  ) {
    return this.suppliersService.updateSupplier(
      vendorId,
      supplierId,
      actorId,
      dto,
    );
  }

  deleteSupplier(vendorId: string, supplierId: string, actorId: string) {
    return this.suppliersService.deleteSupplier(vendorId, supplierId, actorId);
  }

  // =========================================================================
  // PURCHASE ORDERS
  // =========================================================================

  async listPurchaseOrders(vendorId: string, query: PurchaseOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.PurchaseOrderWhereInput = {
      vendorId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.supplierId ? { supplierId: query.supplierId } : {}),
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(search
        ? {
            OR: [
              { poNumber: { contains: search, mode: 'insensitive' } },
              {
                supplier: {
                  name: { contains: search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        where,
        include: {
          supplier: { select: { id: true, name: true } },
          warehouse: { select: { id: true, code: true, name: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  }

  async getPurchaseOrder(vendorId: string, poId: string) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id: poId, vendorId },
      include: {
        supplier: true,
        warehouse: { select: { id: true, code: true, name: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                costPrice: true,
                price: true,
                product: { select: { id: true, title: true } },
              },
            },
          },
        },
      },
    });
    if (!po) {
      throw new NotFoundException('Purchase order not found');
    }
    return po;
  }

  async createPurchaseOrder(
    vendorId: string,
    actorId: string,
    dto: CreatePurchaseOrderDto,
  ) {
    const poNumber = dto.poNumber?.trim() || generatePoNumber();

    return this.prisma.$transaction(async (tx) => {
      const [supplier, warehouse] = await Promise.all([
        tx.supplier.findFirst({ where: { id: dto.supplierId, vendorId } }),
        tx.warehouse.findFirst({
          where: { id: dto.warehouseId, vendorId, isActive: true },
        }),
      ]);

      if (!supplier) {
        throw new NotFoundException('Supplier not found for this vendor');
      }
      if (!warehouse) {
        throw new NotFoundException(
          'Active warehouse not found for this vendor',
        );
      }

      const existingPoNumber = await tx.purchaseOrder.findUnique({
        where: { vendorId_poNumber: { vendorId, poNumber } },
      });
      if (existingPoNumber) {
        throw new ConflictException(
          `Purchase order number "${poNumber}" already exists`,
        );
      }

      const uniqueVariantIds = Array.from(
        new Set(dto.items.map((i) => i.variantId)),
      );
      if (uniqueVariantIds.length !== dto.items.length) {
        throw new BadRequestException(
          'Duplicate variantId entries are not allowed in a purchase order',
        );
      }
      const variants = await tx.productVariant.findMany({
        where: { id: { in: uniqueVariantIds }, product: { vendorId } },
        select: { id: true },
      });
      if (variants.length !== uniqueVariantIds.length) {
        throw new NotFoundException(
          'One or more variants do not belong to this vendor',
        );
      }

      const totalCost = computeTotalCost(dto.items);

      const po = await tx.purchaseOrder.create({
        data: {
          vendorId,
          supplierId: supplier.id,
          warehouseId: warehouse.id,
          poNumber,
          status: PurchaseOrderStatus.draft,
          expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : null,
          notes: dto.notes,
          totalCost,
          createdById: actorId,
          items: {
            create: dto.items.map((item) => ({
              variantId: item.variantId,
              quantityOrdered: item.quantityOrdered,
              quantityReceived: 0,
              unitCost: new Prisma.Decimal(item.unitCost),
            })),
          },
        },
        include: {
          supplier: { select: { id: true, name: true } },
          warehouse: { select: { id: true, code: true, name: true } },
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
        action: 'purchase_order.created',
        entityType: 'PurchaseOrder',
        entityId: po.id,
        after: {
          poNumber: po.poNumber,
          status: po.status,
          totalCost: po.totalCost.toString(),
        },
      });

      return po;
    });
  }

  async updatePurchaseOrder(
    vendorId: string,
    poId: string,
    actorId: string,
    dto: UpdatePurchaseOrderDto,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const existingLookup = await tx.purchaseOrder.findFirst({
          where: { id: poId, vendorId },
          select: { id: true },
        });
        if (!existingLookup) {
          throw new NotFoundException('Purchase order not found');
        }

        // Lock PO row FOR UPDATE to prevent race with concurrent markOrdered / cancel
        await tx.$queryRaw`
          SELECT id FROM "PurchaseOrder" WHERE id = ${existingLookup.id} FOR UPDATE
        `;

        const existing = await tx.purchaseOrder.findUniqueOrThrow({
          where: { id: existingLookup.id },
          include: { items: true },
        });
        if (existing.status !== PurchaseOrderStatus.draft) {
          throw new BadRequestException(
            `Only draft purchase orders can be edited (current status: "${existing.status}")`,
          );
        }

        if (dto.supplierId) {
          const supplier = await tx.supplier.findFirst({
            where: { id: dto.supplierId, vendorId },
          });
          if (!supplier) {
            throw new NotFoundException('Supplier not found for this vendor');
          }
        }

        if (dto.warehouseId) {
          const warehouse = await tx.warehouse.findFirst({
            where: { id: dto.warehouseId, vendorId, isActive: true },
          });
          if (!warehouse) {
            throw new NotFoundException(
              'Active warehouse not found for this vendor',
            );
          }
        }

        let newTotalCost: Prisma.Decimal | undefined;
        if (dto.items) {
          const uniqueVariantIds = Array.from(
            new Set(dto.items.map((i) => i.variantId)),
          );
          if (uniqueVariantIds.length !== dto.items.length) {
            throw new BadRequestException(
              'Duplicate variantId entries are not allowed in a purchase order',
            );
          }
          const variants = await tx.productVariant.findMany({
            where: { id: { in: uniqueVariantIds }, product: { vendorId } },
            select: { id: true },
          });
          if (variants.length !== uniqueVariantIds.length) {
            throw new NotFoundException(
              'One or more variants do not belong to this vendor',
            );
          }

          await tx.purchaseOrderItem.deleteMany({
            where: { purchaseOrderId: poId },
          });
          await tx.purchaseOrderItem.createMany({
            data: dto.items.map((item) => ({
              purchaseOrderId: poId,
              variantId: item.variantId,
              quantityOrdered: item.quantityOrdered,
              quantityReceived: 0,
              unitCost: new Prisma.Decimal(item.unitCost),
            })),
          });
          newTotalCost = computeTotalCost(dto.items);
        }

        const updated = await tx.purchaseOrder.update({
          where: { id: poId },
          data: {
            supplierId: dto.supplierId,
            warehouseId: dto.warehouseId,
            expectedAt:
              dto.expectedAt === undefined
                ? undefined
                : dto.expectedAt === null
                  ? null
                  : new Date(dto.expectedAt),
            notes: dto.notes,
            totalCost: newTotalCost,
          },
          include: {
            supplier: { select: { id: true, name: true } },
            warehouse: { select: { id: true, code: true, name: true } },
            items: {
              include: { variant: { select: { id: true, sku: true } } },
            },
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'purchase_order.updated',
          entityType: 'PurchaseOrder',
          entityId: poId,
          before: { totalCost: existing.totalCost.toString() },
          after: { totalCost: updated.totalCost.toString() },
        });

        return updated;
      }),
    );
  }

  async markOrdered(vendorId: string, poId: string, actorId: string) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const po = await tx.purchaseOrder.findFirst({
          where: { id: poId, vendorId },
          include: { items: true },
        });
        if (!po) {
          throw new NotFoundException('Purchase order not found');
        }

        await tx.$queryRaw`
          SELECT id FROM "PurchaseOrder" WHERE id = ${po.id} FOR UPDATE
        `;

        const freshPo = await tx.purchaseOrder.findUniqueOrThrow({
          where: { id: po.id },
          include: { items: true },
        });
        if (freshPo.status !== PurchaseOrderStatus.draft) {
          throw new BadRequestException(
            `Cannot mark purchase order as ordered from status "${freshPo.status}"`,
          );
        }
        if (freshPo.items.length === 0) {
          throw new BadRequestException('Cannot place an empty purchase order');
        }

        // Aggregate ordered quantity per variant
        const qtyByVariant = new Map<string, number>();
        for (const item of freshPo.items) {
          qtyByVariant.set(
            item.variantId,
            (qtyByVariant.get(item.variantId) ?? 0) + item.quantityOrdered,
          );
        }

        // Ensure InventoryLevel rows exist and lock in deterministic id ASC order
        const levelIdByVariant = new Map<string, string>();
        for (const variantId of qtyByVariant.keys()) {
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
          levelIdByVariant.set(variantId, level.id);
        }

        const sortedIds = Array.from(levelIdByVariant.values()).sort();
        await tx.$queryRaw`
          SELECT id FROM "InventoryLevel"
          WHERE id = ANY(${sortedIds})
          ORDER BY id ASC
          FOR UPDATE
        `;

        for (const [variantId, qty] of qtyByVariant.entries()) {
          const levelId = levelIdByVariant.get(variantId)!;
          await tx.inventoryLevel.update({
            where: { id: levelId },
            data: {
              incoming: { increment: qty },
              version: { increment: 1 },
            },
          });
        }

        const updated = await tx.purchaseOrder.update({
          where: { id: freshPo.id },
          data: { status: PurchaseOrderStatus.ordered },
          include: {
            supplier: { select: { id: true, name: true } },
            warehouse: { select: { id: true, code: true, name: true } },
            items: true,
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'purchase_order.ordered',
          entityType: 'PurchaseOrder',
          entityId: updated.id,
          before: { status: PurchaseOrderStatus.draft },
          after: { status: PurchaseOrderStatus.ordered },
        });

        return updated;
      }),
    );
  }

  receivePurchaseOrder(
    vendorId: string,
    poId: string,
    actorId: string,
    dto: ReceivePurchaseOrderDto,
  ) {
    return this.receivingService.receivePurchaseOrder(
      vendorId,
      poId,
      actorId,
      dto,
    );
  }

  async cancelPurchaseOrder(vendorId: string, poId: string, actorId: string) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const po = await tx.purchaseOrder.findFirst({
          where: { id: poId, vendorId },
          include: { items: true },
        });
        if (!po) {
          throw new NotFoundException('Purchase order not found');
        }

        await tx.$queryRaw`
          SELECT id FROM "PurchaseOrder" WHERE id = ${po.id} FOR UPDATE
        `;

        const freshPo = await tx.purchaseOrder.findUniqueOrThrow({
          where: { id: po.id },
          include: { items: true },
        });

        if (
          freshPo.status === PurchaseOrderStatus.received ||
          freshPo.status === PurchaseOrderStatus.cancelled
        ) {
          throw new BadRequestException(
            `Cannot cancel purchase order in status "${freshPo.status}"`,
          );
        }

        if (
          freshPo.status === PurchaseOrderStatus.ordered ||
          freshPo.status === PurchaseOrderStatus.partially_received
        ) {
          const remainingByVariant = new Map<string, number>();
          for (const item of freshPo.items) {
            const remaining = Math.max(
              0,
              item.quantityOrdered - item.quantityReceived,
            );
            if (remaining > 0) {
              remainingByVariant.set(
                item.variantId,
                (remainingByVariant.get(item.variantId) ?? 0) + remaining,
              );
            }
          }

          if (remainingByVariant.size > 0) {
            const levels = await tx.inventoryLevel.findMany({
              where: {
                vendorId,
                warehouseId: freshPo.warehouseId,
                variantId: { in: Array.from(remainingByVariant.keys()) },
              },
              select: { id: true, variantId: true },
            });

            if (levels.length > 0) {
              const sortedIds = levels.map((l) => l.id).sort();
              const lockedRows = await tx.$queryRaw<LockedInventoryLevelRow[]>`
                SELECT id, "variantId", "warehouseId", "onHand", "reserved", "incoming"
                FROM "InventoryLevel"
                WHERE id = ANY(${sortedIds})
                ORDER BY id ASC
                FOR UPDATE
              `;

              for (const row of lockedRows) {
                const dec = remainingByVariant.get(row.variantId) ?? 0;
                if (dec > 0) {
                  await tx.inventoryLevel.update({
                    where: { id: row.id },
                    data: {
                      incoming: Math.max(0, row.incoming - dec),
                      version: { increment: 1 },
                    },
                  });
                }
              }
            }
          }
        }

        const updated = await tx.purchaseOrder.update({
          where: { id: freshPo.id },
          data: { status: PurchaseOrderStatus.cancelled },
          include: {
            supplier: { select: { id: true, name: true } },
            warehouse: { select: { id: true, code: true, name: true } },
            items: true,
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'purchase_order.cancelled',
          entityType: 'PurchaseOrder',
          entityId: updated.id,
          before: { status: freshPo.status },
          after: { status: PurchaseOrderStatus.cancelled },
        });

        return updated;
      }),
    );
  }
}
