import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  OrderStatus,
  PaymentStatus,
  UserStatus,
  VendorMemberStatus,
} from '@prisma/client';
import { VendorPermission } from '../../common/constants/vendor-permissions';
import { VendorContext } from '../../common/decorators/current-user.decorator';
import {
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import {
  OrderStockHelper,
  PRE_SHIP_ORDER_STATUSES,
} from './order-stock.helper';
import {
  LockedOrderRow,
  OrderShipmentsService,
} from './order-shipments.service';
import {
  BuyerOrdersQueryDto,
  CreateShipmentDto,
  CreateShipmentEventDto,
  VendorOrdersQueryDto,
} from './dto/order.dto';

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: [OrderStatus.confirmed, OrderStatus.cancelled],
  confirmed: [
    OrderStatus.processing,
    OrderStatus.packed,
    OrderStatus.shipped,
    OrderStatus.cancelled,
  ],
  processing: [OrderStatus.packed, OrderStatus.shipped, OrderStatus.cancelled],
  packed: [OrderStatus.shipped, OrderStatus.cancelled],
  shipped: [OrderStatus.delivered],
  delivered: [OrderStatus.return_requested],
  return_requested: [OrderStatus.return_approved, OrderStatus.return_rejected],
  return_approved: [OrderStatus.refunded],
  return_rejected: [],
  cancelled: [],
  refunded: [],
};

function requiredPermissionForStatus(status: OrderStatus): VendorPermission {
  if (
    status === OrderStatus.return_approved ||
    status === OrderStatus.return_rejected
  ) {
    return 'returns:manage';
  }
  if (status === OrderStatus.refunded) {
    return 'orders:refund';
  }
  return 'orders:fulfill';
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly stockHelper: OrderStockHelper,
    private readonly shipmentsService: OrderShipmentsService,
  ) {}

  releaseReservedStock(
    tx: PrismaTransactionClient,
    vendorId: string,
    orderId: string,
    actorId: string,
    note: string,
  ): Promise<void> {
    return this.stockHelper.releaseReservedStock(
      tx,
      vendorId,
      orderId,
      actorId,
      note,
    );
  }

  async buyerOrderHistory(userId: string, query: BuyerOrdersQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);

    const where = {
      userId,
      ...(query.checkoutSessionId
        ? { checkoutSessionId: query.checkoutSessionId }
        : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
          vendor: { select: { id: true, name: true, slug: true } },
          shipments: true,
          items: {
            include: {
              variant: {
                include: {
                  images: true,
                  product: {
                    include: {
                      images: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.order.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async buyerOrderDetail(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: {
        vendor: { select: { id: true, name: true, slug: true } },
        shipments: {
          orderBy: { shippedAt: 'desc' },
          include: {
            events: { orderBy: { occurredAt: 'asc' } },
          },
        },
        items: {
          include: {
            review: true,
            variant: {
              include: {
                images: true,
                product: {
                  include: {
                    images: true,
                  },
                },
              },
            },
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'asc' },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  getOrderTracking(userId: string, orderId: string) {
    return this.shipmentsService.getOrderTracking(userId, orderId);
  }

  async cancelBuyerOrder(userId: string, orderId: string, reason?: string) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const lockedOrders = await tx.$queryRaw<LockedOrderRow[]>`
          SELECT id, "vendorId", "userId", status, "paymentStatus"
          FROM "Order"
          WHERE id = ${orderId} AND "userId" = ${userId}
          FOR UPDATE
        `;
        const lockedOrder = lockedOrders[0];
        if (!lockedOrder) {
          throw new NotFoundException('Order not found');
        }

        if (
          lockedOrder.status !== OrderStatus.pending &&
          lockedOrder.status !== OrderStatus.confirmed
        ) {
          throw new BadRequestException(
            `Orders in status "${lockedOrder.status}" cannot be cancelled by buyer`,
          );
        }

        await this.releaseReservedStock(
          tx,
          lockedOrder.vendorId,
          orderId,
          userId,
          reason
            ? `Buyer cancelled order (${orderId}): ${reason}`
            : `Buyer cancelled order (${orderId})`,
        );

        const nextPaymentStatus =
          lockedOrder.paymentStatus === PaymentStatus.paid
            ? PaymentStatus.refunded
            : lockedOrder.paymentStatus;

        const updatedOrder = await tx.order.update({
          where: { id: orderId },
          data: {
            status: OrderStatus.cancelled,
            paymentStatus: nextPaymentStatus,
          },
        });

        if (updatedOrder.couponId) {
          await tx.$executeRaw`
            UPDATE "Coupon"
            SET "usesCount" = GREATEST(0, "usesCount" - 1)
            WHERE id = ${updatedOrder.couponId}
          `;
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: OrderStatus.cancelled,
          },
        });

        await tx.notification.create({
          data: {
            userId,
            type: NotificationType.order_cancelled,
            message: `Your order ${orderId} has been cancelled.`,
            link: `/account/orders/${orderId}`,
          },
        });

        const vendorMembers = await tx.vendorMember.findMany({
          where: {
            vendorId: lockedOrder.vendorId,
            status: VendorMemberStatus.active,
            user: { status: UserStatus.active },
          },
          select: { userId: true },
        });
        if (vendorMembers.length > 0) {
          await tx.notification.createMany({
            data: vendorMembers.map((member) => ({
              userId: member.userId,
              type: NotificationType.order_cancelled,
              message: `Order ${orderId} was cancelled by the buyer.`,
              link: `/dashboard/orders/${orderId}`,
            })),
          });
        }

        await this.audit.log(tx, {
          actorId: userId,
          vendorId: lockedOrder.vendorId,
          action: 'order.cancelled',
          entityType: 'Order',
          entityId: orderId,
          before: {
            status: lockedOrder.status,
            paymentStatus: lockedOrder.paymentStatus,
          },
          after: {
            status: OrderStatus.cancelled,
            paymentStatus: nextPaymentStatus,
            reason: reason ?? null,
          },
        });

        await this.outbox.enqueue(tx, {
          aggregateType: 'Order',
          aggregateId: orderId,
          eventType: 'order.cancelled',
          payload: {
            userId,
            vendorId: lockedOrder.vendorId,
            orderId,
            title: 'Order Cancelled',
            message: `Your order ${orderId} has been cancelled.`,
          },
        });

        return updatedOrder;
      }),
    );
  }

  async requestReturn(userId: string, orderId: string) {
    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const lockedOrders = await tx.$queryRaw<LockedOrderRow[]>`
          SELECT id, "vendorId", "userId", status, "paymentStatus"
          FROM "Order"
          WHERE id = ${orderId} AND "userId" = ${userId}
          FOR UPDATE
        `;
        const lockedOrder = lockedOrders[0];
        if (!lockedOrder) {
          throw new NotFoundException('Order not found');
        }

        if (lockedOrder.status !== OrderStatus.delivered) {
          throw new BadRequestException(
            'Only delivered orders can request returns',
          );
        }

        const updatedOrder = await tx.order.update({
          where: { id: orderId },
          data: { status: OrderStatus.return_requested },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: OrderStatus.return_requested,
          },
        });

        const vendorMembers = await tx.vendorMember.findMany({
          where: {
            vendorId: lockedOrder.vendorId,
            status: VendorMemberStatus.active,
            user: { status: UserStatus.active },
          },
          select: { userId: true },
        });

        if (vendorMembers.length > 0) {
          await tx.notification.createMany({
            data: vendorMembers.map((member) => ({
              userId: member.userId,
              type: NotificationType.return_update,
              message: `Return requested for order ${orderId}.`,
              link: `/dashboard/orders/${orderId}`,
            })),
          });
        }

        await this.audit.log(tx, {
          actorId: userId,
          vendorId: lockedOrder.vendorId,
          action: 'order.return_requested',
          entityType: 'Order',
          entityId: orderId,
          before: { status: lockedOrder.status },
          after: { status: OrderStatus.return_requested },
        });

        return updatedOrder;
      }),
    );
  }

  async vendorOrderList(vendorId: string, query: VendorOrdersQueryDto = {}) {
    const { page, limit, skip } = resolvePagination(query);

    const where = {
      vendorId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: { select: { id: true, name: true, email: true } },
          shipments: true,
          items: {
            include: {
              variant: {
                include: {
                  images: true,
                  product: {
                    include: {
                      images: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.order.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async vendorOrderDetail(vendorId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, vendorId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        shipments: {
          include: {
            warehouse: { select: { id: true, name: true, code: true } },
            events: { orderBy: { occurredAt: 'asc' } },
          },
          orderBy: { shippedAt: 'desc' },
        },
        items: {
          include: {
            variant: {
              include: {
                images: true,
                product: {
                  include: {
                    images: true,
                  },
                },
              },
            },
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'asc' },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found for this vendor');
    }

    return order;
  }

  createShipment(
    vendorId: string,
    actorId: string,
    orderId: string,
    dto: CreateShipmentDto,
  ) {
    return this.shipmentsService.createShipment(
      vendorId,
      actorId,
      orderId,
      dto,
    );
  }

  addShipmentEvent(
    vendorId: string,
    actorId: string,
    orderId: string,
    shipmentId: string,
    dto: CreateShipmentEventDto,
  ) {
    return this.shipmentsService.addShipmentEvent(
      vendorId,
      actorId,
      orderId,
      shipmentId,
      dto,
    );
  }

  private assertVendorOrderPermission(
    vendorContext: VendorContext | undefined,
    newStatus: OrderStatus,
  ): void {
    const requiredPerm = requiredPermissionForStatus(newStatus);
    if (!vendorContext) {
      throw new ForbiddenException(
        `Missing vendor context for required permission: ${requiredPerm}`,
      );
    }
    if (
      !vendorContext.permissions.includes('*') &&
      !vendorContext.permissions.includes(requiredPerm)
    ) {
      throw new ForbiddenException(
        `Missing required vendor permission: ${requiredPerm}`,
      );
    }
  }

  private async recordOrderStatusTransitionSideEffects(
    tx: PrismaTransactionClient,
    params: {
      vendorId: string;
      actorId: string;
      orderId: string;
      lockedOrder: LockedOrderRow;
      newStatus: OrderStatus;
      paymentStatus: PaymentStatus;
      restock: boolean;
    },
  ): Promise<void> {
    const statusMessage = `Your order ${params.orderId} has been updated to status: ${params.newStatus}`;
    await tx.notification.create({
      data: {
        userId: params.lockedOrder.userId,
        type:
          params.newStatus === OrderStatus.cancelled
            ? NotificationType.order_cancelled
            : NotificationType.order_status_changed,
        message: statusMessage,
        link: `/account/orders/${params.orderId}`,
      },
    });

    await this.audit.log(tx, {
      actorId: params.actorId,
      vendorId: params.vendorId,
      action: 'order.status_changed',
      entityType: 'Order',
      entityId: params.orderId,
      before: {
        status: params.lockedOrder.status,
        paymentStatus: params.lockedOrder.paymentStatus,
      },
      after: {
        status: params.newStatus,
        paymentStatus: params.paymentStatus,
        restock: params.restock,
      },
    });

    await this.outbox.enqueue(tx, {
      aggregateType: 'Order',
      aggregateId: params.orderId,
      eventType:
        params.newStatus === OrderStatus.cancelled
          ? 'order.cancelled'
          : 'order.status_changed',
      payload: {
        userId: params.lockedOrder.userId,
        vendorId: params.vendorId,
        orderId: params.orderId,
        status: params.newStatus,
        title: 'Order Update',
        message: statusMessage,
      },
    });
  }

  async updateOrderStatus(
    vendorId: string,
    actorId: string,
    vendorContext: VendorContext | undefined,
    orderId: string,
    newStatus: OrderStatus,
    restock = false,
  ) {
    this.assertVendorOrderPermission(vendorContext, newStatus);

    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const lockedOrders = await tx.$queryRaw<LockedOrderRow[]>`
          SELECT id, "vendorId", "userId", status, "paymentStatus"
          FROM "Order"
          WHERE id = ${orderId} AND "vendorId" = ${vendorId}
          FOR UPDATE
        `;
        const lockedOrder = lockedOrders[0];
        if (!lockedOrder) {
          throw new NotFoundException('Order not found for this vendor');
        }

        if (lockedOrder.status === newStatus) {
          return tx.order.findUniqueOrThrow({ where: { id: orderId } });
        }

        const allowed = VALID_TRANSITIONS[lockedOrder.status] ?? [];
        if (!allowed.includes(newStatus)) {
          throw new BadRequestException(
            `Cannot transition order status from "${lockedOrder.status}" to "${newStatus}"`,
          );
        }

        let paymentStatus: PaymentStatus = lockedOrder.paymentStatus;
        if (
          newStatus === OrderStatus.cancelled ||
          newStatus === OrderStatus.refunded
        ) {
          paymentStatus =
            lockedOrder.paymentStatus === PaymentStatus.paid
              ? PaymentStatus.refunded
              : lockedOrder.paymentStatus;
        } else if (
          newStatus === OrderStatus.delivered &&
          lockedOrder.paymentStatus === PaymentStatus.pending
        ) {
          paymentStatus = PaymentStatus.paid;
        }

        const updatedOrder = await tx.order.update({
          where: { id: orderId },
          data: {
            status: newStatus,
            paymentStatus,
          },
        });

        if (
          newStatus === OrderStatus.cancelled &&
          updatedOrder.couponId &&
          PRE_SHIP_ORDER_STATUSES.has(lockedOrder.status)
        ) {
          await tx.$executeRaw`
            UPDATE "Coupon"
            SET "usesCount" = GREATEST(0, "usesCount" - 1)
            WHERE id = ${updatedOrder.couponId}
          `;
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: newStatus,
          },
        });

        if (newStatus === OrderStatus.delivered) {
          await this.shipmentsService.markPendingShipmentsDelivered(
            tx,
            orderId,
          );
        }

        await this.stockHelper.applyOrderStatusInventoryEffects(tx, {
          vendorId,
          orderId,
          actorId,
          previousStatus: lockedOrder.status,
          newStatus,
          restock,
        });

        await this.recordOrderStatusTransitionSideEffects(tx, {
          vendorId,
          actorId,
          orderId,
          lockedOrder,
          newStatus,
          paymentStatus,
          restock,
        });

        return updatedOrder;
      }),
    );
  }
}
