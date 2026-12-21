import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PrismaDbClient,
  PrismaService,
} from '../../common/prisma/prisma.service';
import {
  buildPaginatedResponse,
  PaginatedResponse,
} from '../../common/dto/pagination.dto';

export interface AuditLogInput {
  actorId: string;
  vendorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}

export interface AuditLogQueryFilters {
  vendorId?: string;
  action?: string;
  entityType?: string;
  actorId?: string;
  page: number;
  limit: number;
}

function toNullableJson(
  value: unknown,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(tx: PrismaDbClient, input: AuditLogInput): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        vendorId: input.vendorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        before: toNullableJson(input.before),
        after: toNullableJson(input.after),
        ipAddress: input.ipAddress ?? null,
      },
    });
  }

  async findPaginated(filters: AuditLogQueryFilters): Promise<
    PaginatedResponse<{
      id: string;
      actorId: string;
      vendorId: string | null;
      action: string;
      entityType: string;
      entityId: string;
      before: Prisma.JsonValue | null;
      after: Prisma.JsonValue | null;
      ipAddress: string | null;
      createdAt: Date;
      actor: { id: string; name: string; email: string };
    }>
  > {
    const where: Prisma.AuditLogWhereInput = {};
    if (filters.vendorId !== undefined) where.vendorId = filters.vendorId;
    if (filters.action) where.action = filters.action;
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.actorId) where.actorId = filters.actorId;

    const skip = (filters.page - 1) * filters.limit;

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, filters.page, filters.limit);
  }
}
