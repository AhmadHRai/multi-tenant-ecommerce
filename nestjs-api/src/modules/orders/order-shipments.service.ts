import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  OrderStatus,
  PaymentStatus,
  ShipmentActorType,
} from '@prisma/client';
import {
  PrismaDbClient,
  PrismaService,
} from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { OrderStockHelper } from './order-stock.helper';
import { CreateShipmentDto, CreateShipmentEventDto } from './dto/order.dto';

export interface LockedOrderRow {
  id: string;
  vendorId: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}

@Injectable()
export class OrderShipmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly stockHelper: OrderStockHelper,
  ) {}

  async getOrderTracking(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      select: {
        id: true,
        status: true,
        paymentStatus: true,
        statusHistory: {
          orderBy: { changedAt: 'asc' },
          select: {
            id: true,
            status: true,
            changedAt: true,
          },
        },
        shipments: {
          orderBy: { shippedAt: 'desc' },
          select: {
            id: true,
            carrier: true,
            trackingNumber: true,
            trackingUrl: true,
            shippedAt: true,
            deliveredAt: true,
            notes: true,
            events: {
              orderBy: { occurredAt: 'asc' },
              select: {
                id: true,
                shipmentId: true,
                status: true,
                title: true,
                description: true,
                location: true,
                actorType: true,
                occurredAt: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      orderId: order.id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      statusHistory: order.statusHistory,
      shipments: order.shipments,
    };
  }

  async createShipment(
    vendorId: string,
    actorId: string,
    orderId: string,
    dto: CreateShipmentDto,
  ) {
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

        if (
          lockedOrder.status !== OrderStatus.confirmed &&
          lockedOrder.status !== OrderStatus.processing &&
          lockedOrder.status !== OrderStatus.packed
        ) {
          throw new BadRequestException(
            `Cannot create shipment for order in status "${lockedOrder.status}"`,
          );
        }

        const firstItem = await tx.orderItem.findFirst({
          where: { orderId },
          select: { warehouseId: true },
        });

        let shipmentWarehouseId = dto.warehouseId ?? null;
        if (shipmentWarehouseId) {
          const wh = await tx.warehouse.findFirst({
            where: { id: shipmentWarehouseId, vendorId },
            select: { id: true },
          });
          if (!wh) {
            throw new NotFoundException('Warehouse not found for this vendor');
          }
        } else {
          shipmentWarehouseId =
            await this.stockHelper.resolveWarehouseIdForItem(
              tx,
              vendorId,
              firstItem?.warehouseId ?? null,
            );
        }

        const shipment = await tx.shipment.create({
          data: {
            orderId,
            vendorId,
            warehouseId: shipmentWarehouseId,
            carrier: dto.carrier,
            trackingNumber: dto.trackingNumber,
            trackingUrl: dto.trackingUrl,
            notes: dto.notes,
          },
        });

        await tx.shipmentEvent.create({
          data: {
            shipmentId: shipment.id,
            status: 'shipped',
            title: 'Shipment created',
            description: `Shipped via ${dto.carrier} (Tracking: ${dto.trackingNumber})`,
            actorType: ShipmentActorType.vendor,
          },
        });

        await this.stockHelper.deductShippedInventory(tx, {
          vendorId,
          orderId,
          actorId,
          upsertMissingLevel: false,
          fallbackWarehouseId: shipmentWarehouseId,
          note: `Shipped via ${dto.carrier} (${dto.trackingNumber})`,
        });

        const updatedOrder = await tx.order.update({
          where: { id: orderId },
          data: { status: OrderStatus.shipped },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: OrderStatus.shipped,
          },
        });

        const shipMsg = `Your order ${orderId} has shipped via ${dto.carrier} (Tracking: ${dto.trackingNumber}).`;
        await tx.notification.create({
          data: {
            userId: lockedOrder.userId,
            type: NotificationType.order_status_changed,
            message: shipMsg,
            link: `/account/orders/${orderId}`,
          },
        });

        await this.audit.log(tx, {
          actorId,
          vendorId,
          action: 'order.shipped',
          entityType: 'Order',
          entityId: orderId,
          before: { status: lockedOrder.status },
          after: {
            status: OrderStatus.shipped,
            shipmentId: shipment.id,
            carrier: dto.carrier,
            trackingNumber: dto.trackingNumber,
          },
        });

        await this.outbox.enqueue(tx, {
          aggregateType: 'Order',
          aggregateId: orderId,
          eventType: 'order.shipped',
          payload: {
            userId: lockedOrder.userId,
            vendorId,
            orderId,
            shipmentId: shipment.id,
            title: 'Order Shipped',
            message: shipMsg,
          },
        });

        return { order: updatedOrder, shipment };
      }),
    );
  }

  async addShipmentEvent(
    vendorId: string,
    actorId: string,
    orderId: string,
    shipmentId: string,
    dto: CreateShipmentEventDto,
  ) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { id: shipmentId, orderId, vendorId },
      select: {
        id: true,
        deliveredAt: true,
        order: { select: { userId: true } },
      },
    });
    if (!shipment) {
      throw new NotFoundException(
        'Shipment not found for this order and vendor',
      );
    }

    const occurredAt = dto.occurredAt ?? new Date();

    return this.prisma.$transaction(async (tx) => {
      const event = await tx.shipmentEvent.create({
        data: {
          shipmentId,
          status: dto.status,
          title: dto.title,
          description: dto.description ?? null,
          location: dto.location ?? null,
          actorType: dto.actorType ?? ShipmentActorType.vendor,
          occurredAt,
        },
      });

      if (dto.status === 'delivered' && !shipment.deliveredAt) {
        await tx.shipment.update({
          where: { id: shipmentId },
          data: { deliveredAt: occurredAt },
        });
      }

      const notifMsg = `Tracking update for order ${orderId}: ${dto.title}`;
      await tx.notification.create({
        data: {
          userId: shipment.order.userId,
          type: NotificationType.order_status_changed,
          message: notifMsg,
          link: `/account/orders/${orderId}`,
        },
      });

      await this.audit.log(tx, {
        actorId,
        vendorId,
        action: 'shipment.event_added',
        entityType: 'Shipment',
        entityId: shipmentId,
        after: {
          orderId,
          status: dto.status,
          title: dto.title,
          location: dto.location ?? null,
        },
      });

      await this.outbox.enqueue(tx, {
        aggregateType: 'Shipment',
        aggregateId: shipmentId,
        eventType: 'order.shipment_event',
        payload: {
          userId: shipment.order.userId,
          vendorId,
          orderId,
          shipmentId,
          status: dto.status,
          title: dto.title,
          message: dto.description ?? notifMsg,
        },
      });

      return event;
    });
  }

  async markPendingShipmentsDelivered(
    tx: PrismaDbClient,
    orderId: string,
  ): Promise<void> {
    const deliveredAt = new Date();
    const pendingShipments = await tx.shipment.findMany({
      where: { orderId, deliveredAt: null },
      select: { id: true },
    });
    if (pendingShipments.length === 0) {
      return;
    }

    await tx.shipment.updateMany({
      where: { id: { in: pendingShipments.map((s) => s.id) } },
      data: { deliveredAt },
    });

    await tx.shipmentEvent.createMany({
      data: pendingShipments.map((s) => ({
        shipmentId: s.id,
        status: 'delivered',
        title: 'Delivered',
        description: 'Package marked as delivered',
        actorType: ShipmentActorType.vendor,
        occurredAt: deliveredAt,
      })),
    });
  }
}
