import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginatedResponse } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateSupplierDto,
  SuppliersQueryDto,
  UpdateSupplierDto,
} from './dto/purchasing.dto';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listSuppliers(vendorId: string, query: SuppliersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.SupplierWhereInput = {
      vendorId,
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { contactName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const db = this.prisma.forVendor(vendorId);
    const [data, total] = await Promise.all([
      db.supplier.findMany({
        where,
        include: {
          _count: { select: { purchaseOrders: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      db.supplier.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  }

  async createSupplier(
    vendorId: string,
    actorId: string,
    dto: CreateSupplierDto,
  ) {
    return this.prisma.vendorTransaction(vendorId, async (tx) => {
      const supplier = await tx.supplier.create({
        data: {
          vendorId,
          name: dto.name.trim(),
          contactName: dto.contactName?.trim(),
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          address: dto.address?.trim(),
          leadTimeDays: dto.leadTimeDays,
          paymentTerms: dto.paymentTerms?.trim(),
          isActive: dto.isActive ?? true,
        },
      });

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'supplier.created',
        entityType: 'Supplier',
        entityId: supplier.id,
        after: { name: supplier.name, email: supplier.email },
      });

      return supplier;
    });
  }

  async updateSupplier(
    vendorId: string,
    supplierId: string,
    actorId: string,
    dto: UpdateSupplierDto,
  ) {
    return this.prisma.vendorTransaction(vendorId, async (tx) => {
      const existing = await tx.supplier.findFirst({
        where: { id: supplierId, vendorId },
      });
      if (!existing) {
        throw new NotFoundException('Supplier not found for this vendor');
      }

      const updated = await tx.supplier.update({
        where: { id: supplierId },
        data: {
          name: dto.name !== undefined ? dto.name.trim() : undefined,
          contactName:
            dto.contactName === undefined
              ? undefined
              : dto.contactName === null
                ? null
                : dto.contactName.trim(),
          email:
            dto.email === undefined
              ? undefined
              : dto.email === null
                ? null
                : dto.email.trim().toLowerCase(),
          phone:
            dto.phone === undefined
              ? undefined
              : dto.phone === null
                ? null
                : dto.phone.trim(),
          address:
            dto.address === undefined
              ? undefined
              : dto.address === null
                ? null
                : dto.address.trim(),
          leadTimeDays: dto.leadTimeDays,
          paymentTerms:
            dto.paymentTerms === undefined
              ? undefined
              : dto.paymentTerms === null
                ? null
                : dto.paymentTerms.trim(),
          isActive: dto.isActive,
        },
      });

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'supplier.updated',
        entityType: 'Supplier',
        entityId: supplierId,
        before: { name: existing.name, isActive: existing.isActive },
        after: { name: updated.name, isActive: updated.isActive },
      });

      return updated;
    });
  }

  async deleteSupplier(vendorId: string, supplierId: string, actorId: string) {
    return this.prisma.vendorTransaction(vendorId, async (tx) => {
      const supplier = await tx.supplier.findFirst({
        where: { id: supplierId, vendorId },
        include: { _count: { select: { purchaseOrders: true } } },
      });
      if (!supplier) {
        throw new NotFoundException('Supplier not found for this vendor');
      }

      if (supplier._count.purchaseOrders > 0) {
        throw new BadRequestException(
          'Cannot delete a supplier with existing purchase orders. Deactivate it instead.',
        );
      }

      await tx.supplier.delete({ where: { id: supplierId } });

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'supplier.deleted',
        entityType: 'Supplier',
        entityId: supplierId,
        before: { name: supplier.name },
      });

      return { deleted: true, id: supplierId };
    });
  }
}
