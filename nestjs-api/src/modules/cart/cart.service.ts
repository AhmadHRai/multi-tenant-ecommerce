import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  PUBLIC_VARIANT_SELECT,
  PUBLIC_VENDOR_SELECT,
} from '../../common/prisma/domain-helpers';
import { CartOwner } from '../../common/decorators/current-cart-owner.decorator';
import { ProductStatus, VendorStatus } from '@prisma/client';

const CART_INCLUDE = {
  items: {
    include: {
      variant: {
        select: {
          ...PUBLIC_VARIANT_SELECT,
          images: {
            orderBy: {
              order: 'asc' as const,
            },
          },
          inventoryLevels: {
            where: {
              warehouse: { isActive: true },
            },
            select: {
              onHand: true,
              reserved: true,
              warehouseId: true,
            },
          },
          product: {
            include: {
              vendor: { select: PUBLIC_VENDOR_SELECT },
              images: {
                orderBy: {
                  order: 'asc' as const,
                },
              },
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: 'asc' as const,
    },
  },
};

function computeAvailableStock(variant: {
  trackInventory: boolean;
  stock: number;
  inventoryLevels?: { onHand: number; reserved: number }[];
}): number {
  if (!variant.trackInventory) {
    return Number.MAX_SAFE_INTEGER;
  }
  if (variant.inventoryLevels && variant.inventoryLevels.length > 0) {
    // Each order line fulfills from a single active warehouse; expose max single-warehouse available stock
    return variant.inventoryLevels.reduce(
      (max, lvl) => Math.max(max, Math.max(0, lvl.onHand - lvl.reserved)),
      0,
    );
  }
  return Math.max(0, variant.stock);
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private validateOwner(owner: CartOwner): void {
    if (!owner.userId && !owner.guestId) {
      throw new BadRequestException(
        'Session identification is required (User ID or Guest ID)',
      );
    }
  }

  async getCart(owner: CartOwner) {
    this.validateOwner(owner);

    const whereClause = owner.userId
      ? { userId: owner.userId }
      : { guestId: owner.guestId };

    return this.prisma.cart.findUnique({
      where: whereClause,
      include: CART_INCLUDE,
    });
  }

  async getOrCreateCart(owner: CartOwner) {
    this.validateOwner(owner);

    const cart = await this.getCart(owner);
    if (cart) {
      return cart;
    }

    const data = owner.userId
      ? { userId: owner.userId }
      : { guestId: owner.guestId };

    return this.prisma.cart.create({
      data,
      include: CART_INCLUDE,
    });
  }

  async addItem(owner: CartOwner, productVariantId: string, quantity: number) {
    this.validateOwner(owner);

    const variant = await this.prisma.productVariant.findUnique({
      where: { id: productVariantId },
      include: {
        product: {
          include: { vendor: { select: { status: true, name: true } } },
        },
        inventoryLevels: {
          where: { warehouse: { isActive: true } },
          select: { onHand: true, reserved: true },
        },
      },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    if (
      variant.product.status !== ProductStatus.published ||
      variant.product.vendor.status !== VendorStatus.active
    ) {
      throw new BadRequestException('This product is not available');
    }

    const availableStock = computeAvailableStock(variant);

    if (availableStock < quantity) {
      throw new BadRequestException({
        message: `Only ${availableStock} left in stock.`,
        availableStock,
      });
    }

    const cart = await this.getOrCreateCart(owner);

    const existingItem = await this.prisma.cartItem.findUnique({
      where: {
        cartId_productVariantId: {
          cartId: cart.id,
          productVariantId,
        },
      },
    });

    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;
      if (availableStock < newQuantity) {
        throw new BadRequestException({
          message: `Only ${availableStock} left in stock. (You already have ${existingItem.quantity} in your cart)`,
          availableStock,
        });
      }

      await this.prisma.cartItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: newQuantity,
          priceAtAdd: variant.price,
        },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productVariantId,
          quantity,
          priceAtAdd: variant.price,
        },
      });
    }

    return this.getCart(owner);
  }

  async updateItem(owner: CartOwner, itemId: string, quantity: number) {
    this.validateOwner(owner);

    const cart = await this.getOrCreateCart(owner);

    const item = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
      include: {
        variant: {
          include: {
            product: {
              include: { vendor: { select: { status: true } } },
            },
            inventoryLevels: {
              where: { warehouse: { isActive: true } },
              select: { onHand: true, reserved: true },
            },
          },
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Cart item not found in your cart');
    }

    if (
      item.variant.product.status !== ProductStatus.published ||
      item.variant.product.vendor.status !== VendorStatus.active
    ) {
      throw new BadRequestException('This product is not available');
    }

    const availableStock = computeAvailableStock(item.variant);
    if (availableStock < quantity) {
      throw new BadRequestException({
        message: `Only ${availableStock} left in stock.`,
        availableStock,
      });
    }

    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    return this.getCart(owner);
  }

  async removeItem(owner: CartOwner, itemId: string) {
    this.validateOwner(owner);

    const cart = await this.getOrCreateCart(owner);

    const item = await this.prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
    });

    if (!item) {
      throw new NotFoundException('Cart item not found in your cart');
    }

    await this.prisma.cartItem.delete({
      where: { id: itemId },
    });

    return this.getCart(owner);
  }

  async mergeCart(userId: string, guestId: string) {
    if (!userId || !guestId) {
      throw new BadRequestException(
        'User ID and Guest ID are required for merging',
      );
    }

    const warnings: string[] = [];
    const userCart = await this.getOrCreateCart({ userId });

    const guestCart = await this.prisma.cart.findUnique({
      where: { guestId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: {
                    vendor: { select: { status: true } },
                  },
                },
                inventoryLevels: {
                  where: { warehouse: { isActive: true } },
                  select: { onHand: true, reserved: true },
                },
              },
            },
          },
        },
      },
    });

    if (!guestCart || guestCart.items.length === 0) {
      return { cart: userCart, warnings };
    }

    await this.prisma.$transaction(async (tx) => {
      for (const guestItem of guestCart.items) {
        const variant = guestItem.variant;
        const isAvailable =
          variant.product.status === ProductStatus.published &&
          variant.product.vendor.status === VendorStatus.active;
        const availableStock = isAvailable ? computeAvailableStock(variant) : 0;

        const existingUserItem = await tx.cartItem.findUnique({
          where: {
            cartId_productVariantId: {
              cartId: userCart.id,
              productVariantId: guestItem.productVariantId,
            },
          },
        });

        const desiredQuantity =
          (existingUserItem?.quantity ?? 0) + guestItem.quantity;

        if (availableStock <= 0) {
          warnings.push(
            `"${variant.product.title}" (${variant.sku}) is currently out of stock or unavailable and was not merged.`,
          );
          if (existingUserItem) {
            await tx.cartItem.delete({ where: { id: existingUserItem.id } });
          }
          continue;
        }

        const clampedQuantity = Math.min(desiredQuantity, availableStock);
        if (clampedQuantity < desiredQuantity) {
          warnings.push(
            `"${variant.product.title}" (${variant.sku}) quantity was adjusted from ${desiredQuantity} to ${clampedQuantity} due to available stock.`,
          );
        }

        if (existingUserItem) {
          await tx.cartItem.update({
            where: { id: existingUserItem.id },
            data: {
              quantity: clampedQuantity,
              priceAtAdd: variant.price,
            },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: userCart.id,
              productVariantId: guestItem.productVariantId,
              quantity: clampedQuantity,
              priceAtAdd: variant.price,
            },
          });
        }
      }

      await tx.cart.delete({
        where: { id: guestCart.id },
      });
    });

    const updatedCart = await this.getCart({ userId });
    return { cart: updatedCart, warnings };
  }
}
