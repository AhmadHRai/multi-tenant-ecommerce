import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { syncVariantsAggregateStock } from '../../common/prisma/domain-helpers';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateWarehouseDto, UpdateWarehouseDto } from './dto/inventory.dto';

@Injectable()
export class WarehousesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listWarehouses(vendorId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { vendorId };

    const [items, total] = await Promise.all([
      this.prisma.warehouse.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        include: {
          _count: {
            select: { inventoryLevels: true },
          },
        },
      }),
      this.prisma.warehouse.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async createWarehouse(
    vendorId: string,
    actorId: string,
    dto: CreateWarehouseDto,
  ) {
    const normalizedCode = dto.code.trim().toUpperCase();

    return this.prisma.$transaction(async (tx) => {
      const existingCode = await tx.warehouse.findUnique({
        where: { vendorId_code: { vendorId, code: normalizedCode } },
      });
      if (existingCode) {
        throw new ConflictException(
          `Warehouse code "${normalizedCode}" already exists for this vendor`,
        );
      }

      // Serialize concurrent default-warehouse toggles for this vendor
      await tx.$queryRaw`
        SELECT id FROM "Warehouse" WHERE "vendorId" = ${vendorId} ORDER BY id ASC FOR UPDATE
      `;

      const existingCount = await tx.warehouse.count({ where: { vendorId } });
      const shouldBeDefault = dto.isDefault === true || existingCount === 0;

      if (shouldBeDefault) {
        await tx.warehouse.updateMany({
          where: { vendorId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const warehouse = await tx.warehouse.create({
        data: {
          vendorId,
          name: dto.name.trim(),
          code: normalizedCode,
          address: dto.address
            ? (dto.address as Prisma.InputJsonValue)
            : undefined,
          isDefault: shouldBeDefault,
          isActive: shouldBeDefault ? true : (dto.isActive ?? true),
        },
      });

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'warehouse.created',
        entityType: 'Warehouse',
        entityId: warehouse.id,
        after: {
          name: warehouse.name,
          code: warehouse.code,
          isDefault: warehouse.isDefault,
          isActive: warehouse.isActive,
        },
      });

      return warehouse;
    });
  }

  async updateWarehouse(
    vendorId: string,
    warehouseId: string,
    actorId: string,
    dto: UpdateWarehouseDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "Warehouse" WHERE "vendorId" = ${vendorId} ORDER BY id ASC FOR UPDATE
      `;
      const existing = await tx.warehouse.findFirst({
        where: { id: warehouseId, vendorId },
      });
      if (!existing) {
        throw new NotFoundException('Warehouse not found for this vendor');
      }

      const normalizedCode = dto.code
        ? dto.code.trim().toUpperCase()
        : undefined;
      if (normalizedCode && normalizedCode !== existing.code) {
        const conflict = await tx.warehouse.findUnique({
          where: { vendorId_code: { vendorId, code: normalizedCode } },
        });
        if (conflict) {
          throw new ConflictException(
            `Warehouse code "${normalizedCode}" already exists for this vendor`,
          );
        }
      }

      if (dto.isDefault === false && existing.isDefault) {
        throw new BadRequestException(
          'Cannot unset the default warehouse directly. Set another warehouse as default first.',
        );
      }

      if (dto.isActive === false && existing.isDefault) {
        throw new BadRequestException(
          'Cannot deactivate the default warehouse. Set another active warehouse as default first.',
        );
      }

      if (dto.isActive === false && existing.isActive) {
        const reservedOrStock = await tx.inventoryLevel.findFirst({
          where: {
            warehouseId,
            OR: [{ onHand: { gt: 0 } }, { reserved: { gt: 0 } }],
          },
          select: { id: true },
        });
        if (reservedOrStock) {
          throw new BadRequestException(
            'Cannot deactivate a warehouse with remaining on-hand or reserved stock. Transfer or adjust stock to zero first.',
          );
        }
      }

      if (dto.isDefault === true && !existing.isDefault) {
        if (
          dto.isActive === false ||
          (!existing.isActive && dto.isActive !== true)
        ) {
          throw new BadRequestException(
            'Cannot set an inactive warehouse as default',
          );
        }
        await tx.warehouse.updateMany({
          where: { vendorId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const updated = await tx.warehouse.update({
        where: { id: warehouseId },
        data: {
          name: dto.name !== undefined ? dto.name.trim() : undefined,
          code: normalizedCode,
          address:
            dto.address === undefined
              ? undefined
              : dto.address === null
                ? Prisma.JsonNull
                : (dto.address as Prisma.InputJsonValue),
          isDefault: dto.isDefault,
          isActive: dto.isActive,
        },
      });

      // If active state changed, resync aggregate variant stocks in sorted order
      if (dto.isActive !== undefined && dto.isActive !== existing.isActive) {
        const affectedLevels = await tx.inventoryLevel.findMany({
          where: { warehouseId },
          select: { variantId: true },
        });
        await syncVariantsAggregateStock(
          tx,
          affectedLevels.map((lvl) => lvl.variantId),
        );
      }

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'warehouse.updated',
        entityType: 'Warehouse',
        entityId: warehouseId,
        before: {
          name: existing.name,
          code: existing.code,
          isDefault: existing.isDefault,
          isActive: existing.isActive,
        },
        after: {
          name: updated.name,
          code: updated.code,
          isDefault: updated.isDefault,
          isActive: updated.isActive,
        },
      });

      return updated;
    });
  }

  async deleteWarehouse(
    vendorId: string,
    warehouseId: string,
    actorId: string,
  ) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // Lock Warehouse row FOR UPDATE to prevent concurrent stock writes before cascade delete
        await tx.$queryRaw`
          SELECT id FROM "Warehouse"
          WHERE id = ${warehouseId} AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;

        const warehouse = await tx.warehouse.findFirst({
          where: { id: warehouseId, vendorId },
        });
        if (!warehouse) {
          throw new NotFoundException('Warehouse not found for this vendor');
        }

        if (warehouse.isDefault) {
          throw new BadRequestException(
            'Cannot delete the default warehouse. Assign another warehouse as default first.',
          );
        }

        const nonZeroStock = await tx.inventoryLevel.findFirst({
          where: {
            warehouseId,
            OR: [
              { onHand: { gt: 0 } },
              { reserved: { gt: 0 } },
              { incoming: { gt: 0 } },
            ],
          },
          select: { id: true, onHand: true, reserved: true, incoming: true },
        });

        if (nonZeroStock) {
          throw new BadRequestException(
            'Cannot delete a warehouse that has on-hand, reserved, or incoming stock. Transfer or adjust stock to 0 first.',
          );
        }

        const openPoCount = await tx.purchaseOrder.count({
          where: {
            warehouseId,
            status: { in: ['draft', 'ordered', 'partially_received'] },
          },
        });
        if (openPoCount > 0) {
          throw new BadRequestException(
            'Cannot delete a warehouse with open purchase orders.',
          );
        }

        const openTransferCount = await tx.stockTransfer.count({
          where: {
            OR: [
              { fromWarehouseId: warehouseId },
              { toWarehouseId: warehouseId },
            ],
            status: { in: ['draft', 'in_transit'] },
          },
        });
        if (openTransferCount > 0) {
          throw new BadRequestException(
            'Cannot delete a warehouse with open stock transfers.',
          );
        }

        await tx.warehouse.delete({ where: { id: warehouseId } });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'warehouse.deleted',
          entityType: 'Warehouse',
          entityId: warehouseId,
          before: { name: warehouse.name, code: warehouse.code },
        });

        return { deleted: true, id: warehouseId };
      }),
    );
  }
}
