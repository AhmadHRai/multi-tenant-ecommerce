import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  OrderStatus,
  PaymentIntentStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { randomBytes, randomUUID } from 'crypto';
import { getPaymentEnv } from '../../common/config/env.schema';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OrdersService } from '../orders/orders.service';
import {
  MockConfirmPaymentDto,
  PaymentIntentResponseDto,
} from './dto/payment.dto';

function toResponseDto(intent: {
  id: string;
  checkoutSessionId: string;
  provider: string;
  method: PaymentMethod;
  status: PaymentIntentStatus;
  amount: Prisma.Decimal;
  currency: string;
  clientSecret: string | null;
  failureReason: string | null;
  expiresAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}): PaymentIntentResponseDto {
  return {
    id: intent.id,
    checkoutSessionId: intent.checkoutSessionId,
    provider: intent.provider,
    method: intent.method,
    status: intent.status,
    amount: intent.amount.toFixed(2),
    currency: intent.currency,
    clientSecret: intent.clientSecret,
    failureReason: intent.failureReason,
    expiresAt: intent.expiresAt,
    completedAt: intent.completedAt,
    createdAt: intent.createdAt,
  };
}

@Injectable()
export class PaymentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentsService.name);
  private expiryTimer: ReturnType<typeof setInterval> | null = null;
  private isSweeping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    this.expiryTimer = setInterval(() => {
      void this.expireStaleIntents().catch((err: unknown) => {
        this.logger.error(
          'PaymentIntent expiry sweep failed',
          err instanceof Error ? err.stack : String(err),
        );
      });
    }, 60_000);
    if (typeof this.expiryTimer.unref === 'function') {
      this.expiryTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.expiryTimer) {
      clearInterval(this.expiryTimer);
      this.expiryTimer = null;
    }
  }

  assertMethodAllowed(method: PaymentMethod): void {
    if (method === PaymentMethod.cod) {
      return;
    }
    if (method === PaymentMethod.mock) {
      const env = getPaymentEnv();
      if (!env.mockPaymentsEnabled) {
        throw new ForbiddenException(
          'Mock payments are strictly disabled in production or when ALLOW_MOCK_PAYMENTS is not enabled',
        );
      }
      return;
    }
    throw new BadRequestException(
      'External payment provider is not configured yet. Use "cod" or plug in a PaymentProvider adapter.',
    );
  }

  async createIntentInTx(
    tx: PrismaTransactionClient,
    params: {
      checkoutSessionId: string;
      userId: string;
      method: PaymentMethod;
      amount: Prisma.Decimal;
      currency?: string;
    },
  ): Promise<PaymentIntentResponseDto> {
    this.assertMethodAllowed(params.method);

    const env = getPaymentEnv();
    const isMock = params.method === PaymentMethod.mock;
    const expiresAt = isMock
      ? new Date(Date.now() + env.intentTtlMinutes * 60_000)
      : null;

    const intent = await tx.paymentIntent.create({
      data: {
        checkoutSessionId: params.checkoutSessionId,
        userId: params.userId,
        provider: isMock ? 'mock' : 'cod',
        method: params.method,
        status: PaymentIntentStatus.requires_payment,
        amount: params.amount.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
        currency: params.currency ?? 'USD',
        externalRef: `${params.method}_${randomUUID()}`,
        clientSecret: isMock
          ? `mock_secret_${randomBytes(16).toString('hex')}`
          : null,
        expiresAt,
      },
    });

    return toResponseDto(intent);
  }

  async getIntentForUser(
    userId: string,
    intentId: string,
  ): Promise<PaymentIntentResponseDto> {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { id: intentId, userId },
    });
    if (!intent) {
      throw new NotFoundException('Payment intent not found');
    }
    return toResponseDto(intent);
  }

  async confirmMockPayment(
    userId: string,
    intentId: string,
    dto: MockConfirmPaymentDto,
  ): Promise<PaymentIntentResponseDto> {
    if (!getPaymentEnv().mockPaymentsEnabled) {
      throw new ForbiddenException(
        'Mock payment confirmation is disabled in this environment',
      );
    }

    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<
          Array<{
            id: string;
            checkoutSessionId: string;
            userId: string;
            method: PaymentMethod;
            status: PaymentIntentStatus;
            expiresAt: Date | null;
          }>
        >`
          SELECT id, "checkoutSessionId", "userId", method, status, "expiresAt"
          FROM "PaymentIntent"
          WHERE id = ${intentId} AND "userId" = ${userId}
          FOR UPDATE
        `;
        const row = locked[0];
        if (!row) {
          throw new NotFoundException('Payment intent not found');
        }
        if (row.method !== PaymentMethod.mock) {
          throw new BadRequestException(
            'Only mock payment intents can be confirmed via this endpoint',
          );
        }

        if (
          row.status === PaymentIntentStatus.succeeded ||
          row.status === PaymentIntentStatus.failed ||
          row.status === PaymentIntentStatus.expired ||
          row.status === PaymentIntentStatus.cancelled
        ) {
          const existing = await tx.paymentIntent.findUniqueOrThrow({
            where: { id: intentId },
          });
          return toResponseDto(existing);
        }

        const now = new Date();
        if (row.expiresAt && row.expiresAt < now) {
          await this.failIntentAndCancelOrders(
            tx,
            intentId,
            row.checkoutSessionId,
            userId,
            PaymentIntentStatus.expired,
            'Payment intent expired before confirmation',
          );
          const expired = await tx.paymentIntent.findUniqueOrThrow({
            where: { id: intentId },
          });
          return toResponseDto(expired);
        }

        if (dto.outcome === 'succeeded') {
          const updatedIntent = await tx.paymentIntent.update({
            where: { id: intentId },
            data: {
              status: PaymentIntentStatus.succeeded,
              completedAt: now,
              failureReason: null,
            },
          });

          const orders = await tx.order.findMany({
            where: {
              checkoutSessionId: row.checkoutSessionId,
              status: OrderStatus.pending,
            },
            select: { id: true, vendorId: true },
          });

          for (const order of orders) {
            await tx.order.update({
              where: { id: order.id },
              data: {
                status: OrderStatus.confirmed,
                paymentStatus: PaymentStatus.paid,
              },
            });
            await tx.orderStatusHistory.create({
              data: { orderId: order.id, status: OrderStatus.confirmed },
            });
            await this.audit.log(tx, {
              actorId: userId,
              vendorId: order.vendorId,
              action: 'payment.mock_succeeded',
              entityType: 'Order',
              entityId: order.id,
              after: {
                paymentIntentId: intentId,
                status: OrderStatus.confirmed,
                paymentStatus: PaymentStatus.paid,
              },
            });
          }

          return toResponseDto(updatedIntent);
        }

        await this.failIntentAndCancelOrders(
          tx,
          intentId,
          row.checkoutSessionId,
          userId,
          PaymentIntentStatus.failed,
          dto.failureReason?.trim() || 'Mock payment failed',
        );
        const failed = await tx.paymentIntent.findUniqueOrThrow({
          where: { id: intentId },
        });
        return toResponseDto(failed);
      }),
    );
  }

  private async failIntentAndCancelOrders(
    tx: PrismaTransactionClient,
    intentId: string,
    checkoutSessionId: string,
    actorId: string,
    nextStatus: PaymentIntentStatus,
    reason: string,
  ): Promise<void> {
    await tx.paymentIntent.update({
      where: { id: intentId },
      data: {
        status: nextStatus,
        failureReason: reason,
        completedAt: new Date(),
      },
    });

    const orders = await tx.order.findMany({
      where: {
        checkoutSessionId,
        status: OrderStatus.pending,
      },
      select: { id: true, vendorId: true, couponId: true },
    });

    for (const order of orders) {
      await this.ordersService.releaseReservedStock(
        tx,
        order.vendorId,
        order.id,
        actorId,
        `Payment ${nextStatus}: ${reason}`,
      );
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.cancelled,
          paymentStatus: PaymentStatus.failed,
        },
      });
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status: OrderStatus.cancelled },
      });
      if (order.couponId) {
        await tx.$executeRaw`
          UPDATE "Coupon"
          SET "usesCount" = GREATEST(0, "usesCount" - 1)
          WHERE id = ${order.couponId}
        `;
      }
    }
  }

  async expireStaleIntents(limit = 20): Promise<number> {
    if (this.isSweeping) return 0;
    this.isSweeping = true;
    try {
      const now = new Date();
      const stale = await this.prisma.paymentIntent.findMany({
        where: {
          status: PaymentIntentStatus.requires_payment,
          expiresAt: { lt: now },
        },
        select: { id: true, checkoutSessionId: true, userId: true },
        take: limit,
      });

      for (const item of stale) {
        await this.prisma.$transaction(async (tx) => {
          const locked = await tx.$queryRaw<
            Array<{ id: string; status: PaymentIntentStatus }>
          >`
            SELECT id, status FROM "PaymentIntent"
            WHERE id = ${item.id}
            FOR UPDATE SKIP LOCKED
          `;
          const lockedRow = locked[0];
          if (
            !lockedRow ||
            lockedRow.status !== PaymentIntentStatus.requires_payment
          ) {
            return;
          }
          await this.failIntentAndCancelOrders(
            tx,
            item.id,
            item.checkoutSessionId,
            item.userId,
            PaymentIntentStatus.expired,
            'Payment window expired',
          );
        });
      }

      return stale.length;
    } finally {
      this.isSweeping = false;
    }
  }
}
