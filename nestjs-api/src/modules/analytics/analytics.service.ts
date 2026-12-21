import { Injectable } from '@nestjs/common';
import {
  OrderStatus,
  PlatformRole,
  Prisma,
  ProductStatus,
  ReviewStatus,
  VendorStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { buildPaginatedResponse } from '../../common/dto/pagination.dto';
import {
  AnalyticsDateRangeQueryDto,
  ReorderQueueQueryDto,
  SalesSeriesQueryDto,
  TopProductsQueryDto,
} from './dto/analytics.dto';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildDateFilterSql(
  columnSql: Prisma.Sql,
  from?: string,
  to?: string,
): Prisma.Sql {
  const parts: Prisma.Sql[] = [];
  if (from) {
    parts.push(Prisma.sql`AND ${columnSql} >= ${new Date(from)}`);
  }
  if (to) {
    parts.push(Prisma.sql`AND ${columnSql} <= ${new Date(to)}`);
  }
  return parts.length > 0 ? Prisma.join(parts, ' ') : Prisma.empty;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getVendorOverview(vendorId: string, query: AnalyticsDateRangeQueryDto) {
    const dateFilter = buildDateFilterSql(
      Prisma.sql`o."createdAt"`,
      query.from,
      query.to,
    );

    const [orderStatsRows, cogsRows, statusRows, inventoryRows] =
      await Promise.all([
        this.prisma.$queryRaw<
          {
            gmv: string | null;
            netRevenue: string | null;
            orderCount: bigint;
          }[]
        >`
          SELECT
            COALESCE(SUM(o."total"), 0)::text AS "gmv",
            COALESCE(SUM(o."subtotal" - o."discountAmount"), 0)::text AS "netRevenue",
            COUNT(*)::bigint AS "orderCount"
          FROM "Order" o
          WHERE o."vendorId" = ${vendorId}
            AND o."status" NOT IN ('cancelled', 'refunded')
            ${dateFilter}
        `,
        this.prisma.$queryRaw<{ cogs: string | null }[]>`
          SELECT
            COALESCE(SUM(oi."quantity" * oi."unitCostAtPurchase"), 0)::text AS "cogs"
          FROM "OrderItem" oi
          INNER JOIN "Order" o ON o."id" = oi."orderId"
          WHERE o."vendorId" = ${vendorId}
            AND o."status" NOT IN ('cancelled', 'refunded')
            ${dateFilter}
        `,
        this.prisma.$queryRaw<{ status: OrderStatus; count: bigint }[]>`
          SELECT o."status", COUNT(*)::bigint AS "count"
          FROM "Order" o
          WHERE o."vendorId" = ${vendorId}
            ${dateFilter}
          GROUP BY o."status"
        `,
        this.prisma.$queryRaw<
          {
            lowStockCount: bigint;
            inventoryValuation: string | null;
          }[]
        >`
          SELECT
            COUNT(*) FILTER (WHERE (il."onHand" - il."reserved") <= il."reorderPoint")::bigint AS "lowStockCount",
            COALESCE(SUM(il."onHand" * pv."costPrice"), 0)::text AS "inventoryValuation"
          FROM "InventoryLevel" il
          INNER JOIN "Warehouse" w ON w."id" = il."warehouseId"
          INNER JOIN "ProductVariant" pv ON pv."id" = il."variantId"
          WHERE il."vendorId" = ${vendorId}
            AND w."isActive" = true
        `,
      ]);

    const stats = orderStatsRows[0];
    const gmv = round2(Number(stats?.gmv ?? 0));
    const netRevenue = round2(Number(stats?.netRevenue ?? 0));
    const orderCount = Number(stats?.orderCount ?? 0n);
    const cogs = round2(Number(cogsRows[0]?.cogs ?? 0));
    const grossProfit = round2(netRevenue - cogs);
    const grossMarginPct =
      netRevenue > 0 ? round2((grossProfit / netRevenue) * 100) : 0;
    const aov = orderCount > 0 ? round2(gmv / orderCount) : 0;

    const inv = inventoryRows[0];
    const lowStockCount = Number(inv?.lowStockCount ?? 0n);
    const inventoryValuation = round2(Number(inv?.inventoryValuation ?? 0));

    const ordersByStatus: Record<string, number> = {};
    for (const row of statusRows) {
      ordersByStatus[row.status] = Number(row.count);
    }

    return {
      gmv,
      netRevenue,
      cogs,
      grossProfit,
      grossMarginPct,
      orderCount,
      aov,
      lowStockCount,
      inventoryValuation,
      ordersByStatus,
    };
  }

  async getSalesSeries(vendorId: string, query: SalesSeriesQueryDto) {
    const granularity = query.granularity ?? 'day';
    const truncUnit =
      granularity === 'week'
        ? 'week'
        : granularity === 'month'
          ? 'month'
          : 'day';

    const dateFilter = buildDateFilterSql(
      Prisma.sql`o."createdAt"`,
      query.from,
      query.to,
    );

    const rows = await this.prisma.$queryRaw<
      {
        bucket: Date;
        gmv: string;
        netRevenue: string;
        cogs: string;
        orderCount: bigint;
      }[]
    >`
      WITH order_cogs AS (
        SELECT
          oi."orderId",
          COALESCE(SUM(oi."quantity" * oi."unitCostAtPurchase"), 0) AS "orderCogs"
        FROM "OrderItem" oi
        INNER JOIN "Order" o2 ON o2."id" = oi."orderId"
        WHERE o2."vendorId" = ${vendorId}
          AND o2."status" NOT IN ('cancelled', 'refunded')
          ${buildDateFilterSql(Prisma.sql`o2."createdAt"`, query.from, query.to)}
        GROUP BY oi."orderId"
      )
      SELECT
        date_trunc(${truncUnit}, o."createdAt") AS "bucket",
        COALESCE(SUM(o."total"), 0)::text AS "gmv",
        COALESCE(SUM(o."subtotal" - o."discountAmount"), 0)::text AS "netRevenue",
        COALESCE(SUM(COALESCE(oc."orderCogs", 0)), 0)::text AS "cogs",
        COUNT(o."id")::bigint AS "orderCount"
      FROM "Order" o
      LEFT JOIN order_cogs oc ON oc."orderId" = o."id"
      WHERE o."vendorId" = ${vendorId}
        AND o."status" NOT IN ('cancelled', 'refunded')
        ${dateFilter}
      GROUP BY 1
      ORDER BY 1 ASC
    `;

    return rows.map((r) => {
      const gmv = round2(Number(r.gmv));
      const netRevenue = round2(Number(r.netRevenue));
      const cogs = round2(Number(r.cogs));
      return {
        bucket: r.bucket.toISOString(),
        gmv,
        netRevenue,
        cogs,
        grossProfit: round2(netRevenue - cogs),
        orderCount: Number(r.orderCount),
      };
    });
  }

  async getTopProducts(vendorId: string, query: TopProductsQueryDto) {
    const page = Math.max(1, Math.trunc(query.page ?? 1));
    const limit = Math.min(Math.max(Math.trunc(query.limit ?? 10), 1), 50);
    const offset = (page - 1) * limit;
    const dateFilter = buildDateFilterSql(
      Prisma.sql`o."createdAt"`,
      query.from,
      query.to,
    );

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<
        {
          productId: string;
          title: string;
          unitsSold: bigint;
          revenue: string;
          cogs: string;
        }[]
      >`
        SELECT
          p."id" AS "productId",
          p."title" AS "title",
          COALESCE(SUM(oi."quantity"), 0)::bigint AS "unitsSold",
          COALESCE(SUM(oi."quantity" * oi."unitPriceAtPurchase"), 0)::text AS "revenue",
          COALESCE(SUM(oi."quantity" * oi."unitCostAtPurchase"), 0)::text AS "cogs"
        FROM "OrderItem" oi
        INNER JOIN "Order" o ON o."id" = oi."orderId"
        INNER JOIN "ProductVariant" pv ON pv."id" = oi."productVariantId"
        INNER JOIN "Product" p ON p."id" = pv."productId"
        WHERE o."vendorId" = ${vendorId}
          AND o."status" NOT IN ('cancelled', 'refunded')
          ${dateFilter}
        GROUP BY p."id", p."title"
        ORDER BY SUM(oi."quantity" * oi."unitPriceAtPurchase") DESC, p."id" ASC
        LIMIT ${limit}
        OFFSET ${offset}
      `,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(DISTINCT p."id")::bigint AS "total"
        FROM "OrderItem" oi
        INNER JOIN "Order" o ON o."id" = oi."orderId"
        INNER JOIN "ProductVariant" pv ON pv."id" = oi."productVariantId"
        INNER JOIN "Product" p ON p."id" = pv."productId"
        WHERE o."vendorId" = ${vendorId}
          AND o."status" NOT IN ('cancelled', 'refunded')
          ${dateFilter}
      `,
    ]);

    const total = Number(countRows[0]?.total ?? 0n);
    const items = rows.map((r) => {
      const revenue = round2(Number(r.revenue));
      const cogs = round2(Number(r.cogs));
      return {
        productId: r.productId,
        title: r.title,
        unitsSold: Number(r.unitsSold),
        revenue,
        cogs,
        grossProfit: round2(revenue - cogs),
      };
    });

    return buildPaginatedResponse(items, total, page, limit);
  }

  async getReorderQueue(vendorId: string, query: ReorderQueueQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const [idRows, countRows] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT il."id"
        FROM "InventoryLevel" il
        INNER JOIN "Warehouse" w ON w."id" = il."warehouseId"
        WHERE il."vendorId" = ${vendorId}
          AND w."isActive" = true
          AND (il."onHand" - il."reserved") <= il."reorderPoint"
        ORDER BY (il."onHand" - il."reserved") ASC, il."updatedAt" DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*)::bigint AS "total"
        FROM "InventoryLevel" il
        INNER JOIN "Warehouse" w ON w."id" = il."warehouseId"
        WHERE il."vendorId" = ${vendorId}
          AND w."isActive" = true
          AND (il."onHand" - il."reserved") <= il."reorderPoint"
      `,
    ]);

    const total = Number(countRows[0]?.total ?? 0n);
    const ids = idRows.map((r) => r.id);

    if (ids.length === 0) {
      return buildPaginatedResponse([], total, page, limit);
    }

    const levels = await this.prisma
      .forVendor(vendorId)
      .inventoryLevel.findMany({
        where: { id: { in: ids } },
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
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
      });

    const levelById = new Map(levels.map((l) => [l.id, l]));
    const ordered = ids
      .map((id) => levelById.get(id))
      .filter((l): l is NonNullable<typeof l> => l !== undefined)
      .map((l) => ({
        id: l.id,
        variantId: l.variantId,
        warehouseId: l.warehouseId,
        onHand: l.onHand,
        reserved: l.reserved,
        available: l.onHand - l.reserved,
        incoming: l.incoming,
        reorderPoint: l.reorderPoint,
        reorderQty: l.reorderQty,
        warehouse: l.warehouse,
        variant: l.variant,
      }));

    return buildPaginatedResponse(ordered, total, page, limit);
  }

  async getAdminOverview() {
    const [
      orderStats,
      vendorGroups,
      userGroups,
      suspendedProductsCount,
      flaggedReviewsCount,
    ] = await Promise.all([
      this.prisma.$queryRaw<{ totalGmv: string | null; totalOrders: bigint }[]>`
        SELECT
          COALESCE(SUM(o."total"), 0)::text AS "totalGmv",
          COUNT(*)::bigint AS "totalOrders"
        FROM "Order" o
        WHERE o."status" NOT IN ('cancelled', 'refunded')
      `,
      this.prisma.vendor.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.user.groupBy({
        by: ['platformRole'],
        _count: { _all: true },
      }),
      this.prisma.product.count({
        where: {
          status: ProductStatus.suspended,
          vendor: { status: { not: VendorStatus.deleted } },
        },
      }),
      this.prisma.review.count({
        where: { status: ReviewStatus.flagged },
      }),
    ]);

    const vendorsByStatus: Record<VendorStatus, number> = {
      pending: 0,
      active: 0,
      suspended: 0,
      deleted: 0,
    };
    for (const g of vendorGroups) {
      vendorsByStatus[g.status] = g._count._all;
    }

    const usersByRole: Record<PlatformRole, number> = {
      buyer: 0,
      platform_support: 0,
      platform_ops: 0,
      platform_admin: 0,
    };
    for (const g of userGroups) {
      usersByRole[g.platformRole] = g._count._all;
    }

    return {
      totalGmv: round2(Number(orderStats[0]?.totalGmv ?? 0)),
      totalOrders: Number(orderStats[0]?.totalOrders ?? 0n),
      vendorsByStatus,
      usersByRole,
      suspendedProductsCount,
      flaggedReviewsCount,
    };
  }
}
