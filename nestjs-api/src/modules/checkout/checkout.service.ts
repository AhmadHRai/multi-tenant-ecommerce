import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { syncVariantsAggregateStock } from '../../common/prisma/domain-helpers';
import { AuditService } from '../audit/audit.service';
import { PaymentsService } from '../payments/payments.service';
import { PlaceOrderDto } from './dto/checkout.dto';
import {
  calculateCouponDiscount,
  calculateVendorOrderTotals,
  calculateVendorSubtotal,
} from './checkout-pricing';
import {
  Coupon,
  NotificationType,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  ProductStatus,
  StockMovementReason,
  StockMovementReferenceType,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';

interface LockedInventoryRow {
  id: string;
  vendorId: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

const ZERO = new Prisma.Decimal(0);

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async placeOrder(userId: string, dto: PlaceOrderDto) {
    const paymentMethod = dto.paymentMethod ?? PaymentMethod.cod;
    this.paymentsService.assertMethodAllowed(paymentMethod);
    const initialOrderStatus =
      paymentMethod === PaymentMethod.cod
        ? OrderStatus.confirmed
        : OrderStatus.pending;

    return this.prisma.withRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // 1. Re-fetch and validate shipping address inside transaction
        const address = await tx.address.findFirst({
          where: { id: dto.addressId, userId },
        });
        if (!address) {
          throw new NotFoundException('Shipping address not found');
        }

        const addressSnapshot = {
          label: address.label,
          fullName: address.fullName,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
        };

        // 2. Lock user's Cart row FOR UPDATE to prevent concurrent duplicate-order checkout races
        await tx.$queryRaw`
          SELECT id FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE
        `;

        // Re-fetch cart with live vendor, product, variant & active warehouse inventory
        const cart = await tx.cart.findUnique({
          where: { userId },
          include: {
            items: {
              include: {
                variant: {
                  include: {
                    inventoryLevels: {
                      where: { warehouse: { isActive: true } },
                      include: {
                        warehouse: {
                          select: {
                            id: true,
                            code: true,
                            isDefault: true,
                            createdAt: true,
                          },
                        },
                      },
                    },
                    product: {
                      include: {
                        vendor: true,
                      },
                    },
                  },
                },
              },
              orderBy: { productVariantId: 'asc' },
            },
          },
        });

        if (!cart || cart.items.length === 0) {
          throw new BadRequestException('Cart is empty');
        }

        // 3. Re-verify vendor active & product published inside transaction; collect ALL active InventoryLevel IDs for tracked variants
        const allCandidateLevelIds = new Set<string>();
        const warehouseMetaById = new Map<
          string,
          { isDefault: boolean; createdAt: number }
        >();

        for (const item of cart.items) {
          const { variant } = item;
          const { product } = variant;
          const { vendor } = product;

          if (vendor.status !== VendorStatus.active) {
            throw new BadRequestException(
              `Vendor "${vendor.name}" is not active.`,
            );
          }
          if (product.status !== ProductStatus.published) {
            throw new BadRequestException(
              `Product "${product.title}" is no longer available.`,
            );
          }

          if (variant.trackInventory) {
            if (variant.inventoryLevels.length === 0) {
              throw new BadRequestException(
                `No active warehouse inventory configured for "${product.title}" (${variant.sku}).`,
              );
            }
            for (const lvl of variant.inventoryLevels) {
              allCandidateLevelIds.add(lvl.id);
              warehouseMetaById.set(lvl.warehouseId, {
                isDefault: lvl.warehouse.isDefault,
                createdAt: lvl.warehouse.createdAt.getTime(),
              });
            }
          }
        }

        // 4. Deterministic lock ordering: lock ALL candidate InventoryLevel rows in id ASC order FOR UPDATE
        const sortedLevelIds = Array.from(allCandidateLevelIds).sort();
        const lockedMap = new Map<string, LockedInventoryRow>();
        const lockedByVariant = new Map<string, LockedInventoryRow[]>();

        if (sortedLevelIds.length > 0) {
          const lockedRows = await tx.$queryRaw<LockedInventoryRow[]>`
            SELECT id, "vendorId", "variantId", "warehouseId", "onHand", "reserved", "reorderPoint"
            FROM "InventoryLevel"
            WHERE id = ANY(${sortedLevelIds}::text[])
            ORDER BY id ASC
            FOR UPDATE
          `;

          for (const row of lockedRows) {
            const copy = { ...row };
            lockedMap.set(copy.id, copy);
            const list = lockedByVariant.get(copy.variantId) ?? [];
            list.push(copy);
            lockedByVariant.set(copy.variantId, list);
          }
        }

        // 5. Allocate locked InventoryLevel under lock (preferring default warehouse with enough stock, then any active warehouse)
        const itemAllocatedLevelId = new Map<string, string>();
        const plannedReserveByLevelId = new Map<string, number>();

        for (const item of cart.items) {
          if (!item.variant.trackInventory) continue;
          const variantLevels = [
            ...(lockedByVariant.get(item.productVariantId) ?? []),
          ];
          variantLevels.sort((a, b) => {
            const metaA = warehouseMetaById.get(a.warehouseId);
            const metaB = warehouseMetaById.get(b.warehouseId);
            const defA = metaA?.isDefault ?? false;
            const defB = metaB?.isDefault ?? false;
            if (defA !== defB) return defA ? -1 : 1;
            return (metaA?.createdAt ?? 0) - (metaB?.createdAt ?? 0);
          });

          const chosen = variantLevels.find((lvl) => {
            const alreadyPlanned = plannedReserveByLevelId.get(lvl.id) ?? 0;
            return lvl.onHand - lvl.reserved - alreadyPlanned >= item.quantity;
          });

          if (!chosen) {
            const maxAvailable = variantLevels.reduce((max, lvl) => {
              const alreadyPlanned = plannedReserveByLevelId.get(lvl.id) ?? 0;
              return Math.max(
                max,
                Math.max(0, lvl.onHand - lvl.reserved - alreadyPlanned),
              );
            }, 0);
            throw new BadRequestException(
              `Insufficient stock in any single warehouse for "${item.variant.product.title}" (${item.variant.sku}). Max available: ${maxAvailable}, requested: ${item.quantity}`,
            );
          }

          itemAllocatedLevelId.set(item.id, chosen.id);
          plannedReserveByLevelId.set(
            chosen.id,
            (plannedReserveByLevelId.get(chosen.id) ?? 0) + item.quantity,
          );
        }

        // 6. Group cart items by vendor (sorted vendorIds) and compute vendor subtotals
        const itemsByVendor = new Map<string, typeof cart.items>();
        for (const item of cart.items) {
          const vendorId = item.variant.product.vendorId;
          const list = itemsByVendor.get(vendorId) ?? [];
          list.push(item);
          itemsByVendor.set(vendorId, list);
        }
        const sortedVendorIds = Array.from(itemsByVendor.keys()).sort();

        const subtotalByVendor = new Map<string, Prisma.Decimal>();
        for (const vendorId of sortedVendorIds) {
          const groupItems = itemsByVendor.get(vendorId)!;
          subtotalByVendor.set(
            vendorId,
            calculateVendorSubtotal(
              groupItems.map((item) => ({
                unitPrice: item.variant.price,
                quantity: item.quantity,
              })),
            ),
          );
        }

        // 7. Validate and atomically claim coupons in deterministic coupon.id ASC order
        const couponCodes = Array.from(
          new Set((dto.couponCodes ?? []).map((c) => c.trim()).filter(Boolean)),
        );
        const appliedCouponByVendor = new Map<
          string,
          { coupon: Coupon; discountAmount: Prisma.Decimal }
        >();
        const now = new Date();

        if (couponCodes.length > 0) {
          const candidateCoupons = await tx.coupon.findMany({
            where: {
              vendorId: { in: sortedVendorIds },
              code: { in: couponCodes },
            },
            orderBy: { id: 'asc' },
          });

          const matchedCodes = new Set(candidateCoupons.map((c) => c.code));
          const unknownCodes = couponCodes.filter(
            (code) => !matchedCodes.has(code),
          );
          if (unknownCodes.length > 0) {
            throw new BadRequestException(
              `Invalid coupon code(s): ${unknownCodes.join(', ')}`,
            );
          }

          // Deduplicate one coupon per vendor while preserving coupon.id ASC lock order
          const selectedCoupons: Coupon[] = [];
          const seenVendor = new Set<string>();
          for (const coupon of candidateCoupons) {
            if (seenVendor.has(coupon.vendorId)) continue;
            seenVendor.add(coupon.vendorId);

            if (!coupon.isActive) {
              throw new BadRequestException(
                `Coupon "${coupon.code}" is inactive`,
              );
            }
            if (coupon.startsAt && coupon.startsAt > now) {
              throw new BadRequestException(
                `Coupon "${coupon.code}" is not yet active`,
              );
            }
            if (coupon.expiresAt && coupon.expiresAt < now) {
              throw new BadRequestException(
                `Coupon "${coupon.code}" has expired`,
              );
            }
            const vendorSubtotal = subtotalByVendor.get(coupon.vendorId)!;
            if (
              coupon.minSubtotal !== null &&
              vendorSubtotal.lessThan(coupon.minSubtotal)
            ) {
              throw new BadRequestException(
                `Coupon "${coupon.code}" requires a minimum subtotal of ${coupon.minSubtotal.toFixed(2)}`,
              );
            }
            selectedCoupons.push(coupon);
          }

          // Already sorted by coupon.id ASC — execute atomic conditional UPDATE in deterministic order
          for (const coupon of selectedCoupons) {
            const affected = await tx.$executeRaw`
              UPDATE "Coupon"
              SET "usesCount" = "usesCount" + 1
              WHERE id = ${coupon.id}
                AND "isActive" = true
                AND ("startsAt" IS NULL OR "startsAt" <= NOW())
                AND ("expiresAt" IS NULL OR "expiresAt" >= NOW())
                AND ("maxUses" IS NULL OR "usesCount" < "maxUses")
            `;
            if (affected === 0) {
              throw new BadRequestException(
                `Coupon "${coupon.code}" has reached its usage limit or is inactive`,
              );
            }

            const vendorSubtotal = subtotalByVendor.get(coupon.vendorId)!;
            const discountAmount = calculateCouponDiscount(
              coupon,
              vendorSubtotal,
            );

            appliedCouponByVendor.set(coupon.vendorId, {
              coupon,
              discountAmount,
            });
          }
        }

        // Batch-fetch active vendor members for ALL vendors in ONE query (zero N+1)
        const allVendorMembers = await tx.vendorMember.findMany({
          where: {
            vendorId: { in: sortedVendorIds },
            status: VendorMemberStatus.active,
            user: { status: UserStatus.active },
          },
          select: { vendorId: true, userId: true },
        });
        const memberUserIdsByVendor = new Map<string, string[]>();
        for (const m of allVendorMembers) {
          const arr = memberUserIdsByVendor.get(m.vendorId) ?? [];
          arr.push(m.userId);
          memberUserIdsByVendor.set(m.vendorId, arr);
        }

        // 8. Create CheckoutSession & Orders
        const session = await tx.checkoutSession.create({
          data: {
            userId,
            addressId: dto.addressId,
            paymentMethod,
            shippingAddressSnapshot: addressSnapshot,
          },
        });

        const ordersCreated: Order[] = [];
        let sessionTotal = ZERO;
        const stockMovementsToCreate: Prisma.StockMovementCreateManyInput[] =
          [];
        const notificationsToCreate: Prisma.NotificationCreateManyInput[] = [];
        const touchedVariantIds = new Set<string>();

        for (const vendorId of sortedVendorIds) {
          const groupItems = itemsByVendor.get(vendorId);
          const firstItem = groupItems?.[0];
          if (!groupItems || !firstItem) {
            continue;
          }
          const vendor = firstItem.variant.product.vendor;
          const allFreeShipping = groupItems.every(
            (item) => item.variant.product.freeShipping,
          );
          const appliedCouponInfo = appliedCouponByVendor.get(vendorId);
          const { subtotal, shippingFee, discountAmount, total } =
            calculateVendorOrderTotals({
              subtotal: subtotalByVendor.get(vendorId)!,
              flatShippingFee: vendor.flatShippingFee,
              allFreeShipping,
              discountAmount: appliedCouponInfo?.discountAmount,
            });

          sessionTotal = sessionTotal.plus(total);

          const order = await tx.order.create({
            data: {
              checkoutSessionId: session.id,
              vendorId,
              userId,
              couponId: appliedCouponInfo?.coupon.id ?? null,
              status: initialOrderStatus,
              paymentMethod,
              paymentStatus: PaymentStatus.pending,
              subtotal,
              shippingFee,
              discountAmount,
              total,
              shippingAddressSnapshot: addressSnapshot,
            },
          });

          ordersCreated.push(order);

          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              status: initialOrderStatus,
            },
          });

          await tx.orderItem.createMany({
            data: groupItems.map((item) => {
              const levelId = itemAllocatedLevelId.get(item.id);
              const locked = levelId ? lockedMap.get(levelId) : undefined;
              return {
                orderId: order.id,
                productVariantId: item.productVariantId,
                warehouseId: locked?.warehouseId ?? null,
                quantity: item.quantity,
                unitPriceAtPurchase: item.variant.price,
                unitCostAtPurchase: item.variant.costPrice,
              };
            }),
          });

          const vendorMemberIds = memberUserIdsByVendor.get(vendorId) ?? [];

          for (const item of groupItems) {
            if (!item.variant.trackInventory) continue;
            const levelId = itemAllocatedLevelId.get(item.id)!;
            const locked = lockedMap.get(levelId)!;

            locked.reserved += item.quantity;
            touchedVariantIds.add(item.productVariantId);

            await tx.inventoryLevel.update({
              where: { id: locked.id },
              data: {
                reserved: { increment: item.quantity },
                version: { increment: 1 },
              },
            });

            stockMovementsToCreate.push({
              vendorId,
              variantId: item.productVariantId,
              warehouseId: locked.warehouseId,
              actorId: userId,
              changeOnHand: 0,
              changeReserved: item.quantity,
              balanceAfter: locked.onHand,
              unitCost: item.variant.costPrice,
              reason: StockMovementReason.purchase_reserve,
              referenceType: StockMovementReferenceType.order,
              referenceId: order.id,
              note: `Reserved for order ${order.id}`,
            });

            const availableAfter = locked.onHand - locked.reserved;
            if (availableAfter === 0) {
              for (const memberUserId of vendorMemberIds) {
                notificationsToCreate.push({
                  userId: memberUserId,
                  type: NotificationType.out_of_stock,
                  message: `Product variant "${item.variant.sku}" is out of stock.`,
                  link: '/dashboard/inventory',
                });
              }
            } else if (availableAfter <= locked.reorderPoint) {
              for (const memberUserId of vendorMemberIds) {
                notificationsToCreate.push({
                  userId: memberUserId,
                  type: NotificationType.low_stock,
                  message: `Product variant "${item.variant.sku}" is low on stock (${availableAfter} available).`,
                  link: '/dashboard/inventory',
                });
              }
            }
          }

          for (const memberUserId of vendorMemberIds) {
            notificationsToCreate.push({
              userId: memberUserId,
              type: NotificationType.order_placed,
              message: `A new order (${order.id}) has been placed for your store.`,
              link: `/dashboard/orders/${order.id}`,
            });
          }

          await this.audit.log(tx, {
            actorId: userId,
            vendorId,
            action: 'order.placed',
            entityType: 'Order',
            entityId: order.id,
            after: {
              status: order.status,
              total: order.total.toFixed(2),
              itemCount: groupItems.length,
            },
          });
        }

        // 9. Sync ProductVariant.stock via canonical sorted FOR UPDATE helper
        await syncVariantsAggregateStock(tx, touchedVariantIds);

        if (stockMovementsToCreate.length > 0) {
          await tx.stockMovement.createMany({
            data: stockMovementsToCreate,
          });
        }

        notificationsToCreate.push({
          userId,
          type: NotificationType.order_placed,
          message: `Your order has been placed successfully! Checkout session: ${session.id}`,
          link: '/account/orders',
        });

        await tx.notification.createMany({
          data: notificationsToCreate,
        });

        const paymentIntent = await this.paymentsService.createIntentInTx(tx, {
          checkoutSessionId: session.id,
          userId,
          method: paymentMethod,
          amount: sessionTotal,
        });

        await tx.cartItem.deleteMany({
          where: { cartId: cart.id },
        });

        return {
          checkoutSessionId: session.id,
          paymentIntent,
          orders: ordersCreated,
        };
      }),
    );
  }
}
