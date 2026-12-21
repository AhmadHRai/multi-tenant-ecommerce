import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  buildPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { CustomersQueryDto } from './dto/customers.dto';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async listVendorCustomers(vendorId: string, query: CustomersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;
    const search = query.search?.trim();

    const searchSql = search
      ? Prisma.sql`AND (u."name" ILIKE ${`%${search}%`} OR u."email" ILIKE ${`%${search}%`})`
      : Prisma.empty;

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<
        {
          userId: string;
          name: string;
          email: string;
          orderCount: bigint;
          totalSpent: string;
          lastOrderAt: Date;
        }[]
      >`
        SELECT
          u."id" AS "userId",
          u."name" AS "name",
          u."email" AS "email",
          COUNT(o."id")::bigint AS "orderCount",
          COALESCE(SUM(CASE WHEN o."status" NOT IN ('cancelled', 'refunded') THEN o."total" ELSE 0 END), 0)::text AS "totalSpent",
          MAX(o."createdAt") AS "lastOrderAt"
        FROM "Order" o
        INNER JOIN "User" u ON u."id" = o."userId"
        WHERE o."vendorId" = ${vendorId}
          ${searchSql}
        GROUP BY u."id", u."name", u."email"
        ORDER BY MAX(o."createdAt") DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(DISTINCT o."userId")::bigint AS "total"
        FROM "Order" o
        INNER JOIN "User" u ON u."id" = o."userId"
        WHERE o."vendorId" = ${vendorId}
          ${searchSql}
      `,
    ]);

    const total = Number(countRows[0]?.total ?? 0n);
    const data = rows.map((row) => ({
      userId: row.userId,
      name: row.name,
      email: row.email,
      orderCount: Number(row.orderCount),
      totalSpent: round2(Number(row.totalSpent)),
      lastOrderAt: row.lastOrderAt.toISOString(),
    }));

    return buildPaginatedResponse(data, total, page, limit);
  }

  async getCustomerOrders(
    vendorId: string,
    userId: string,
    query: PaginationQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      vendorId,
      userId,
    };

    const db = this.prisma.forVendor(vendorId);
    const [data, total] = await Promise.all([
      db.order.findMany({
        where,
        include: {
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
          shipments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      db.order.count({ where }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  }
}
