import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, ProductStatus, VendorStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CartService } from './cart.service';

interface CartTxMock {
  cartItem: {
    findUnique: jest.Mock;
    update: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
  };
  cart: {
    delete: jest.Mock;
  };
}

describe('CartService', () => {
  let service: CartService;
  let txMock: CartTxMock;
  let prismaMock: {
    cart: { findUnique: jest.Mock; create: jest.Mock };
    productVariant: { findUnique: jest.Mock };
    cartItem: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    txMock = {
      cartItem: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({}),
        delete: jest.fn().mockResolvedValue({}),
      },
      cart: {
        delete: jest.fn().mockResolvedValue({}),
      },
    };

    prismaMock = {
      cart: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      productVariant: {
        findUnique: jest.fn(),
      },
      cartItem: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
        delete: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((cb: (tx: CartTxMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
  });

  describe('getCart & getOrCreateCart', () => {
    it('throws BadRequestException when neither userId nor guestId is provided', async () => {
      await expect(service.getCart({})).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('retrieves user cart by userId when authenticated', async () => {
      prismaMock.cart.findUnique.mockResolvedValue({
        id: 'cart-u1',
        userId: 'u-1',
        items: [],
      });

      const cart = await service.getCart({
        userId: 'u-1',
        guestId: 'guest-ignored',
      });

      expect(cart?.id).toBe('cart-u1');
      expect(prismaMock.cart.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'u-1' } }),
      );
    });

    it('retrieves guest cart by guestId when unauthenticated', async () => {
      prismaMock.cart.findUnique.mockResolvedValue({
        id: 'cart-g1',
        guestId: 'guest-1',
        items: [],
      });

      const cart = await service.getCart({ guestId: 'guest-1' });

      expect(cart?.id).toBe('cart-g1');
      expect(prismaMock.cart.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { guestId: 'guest-1' } }),
      );
    });

    it('creates a new guest cart if none exists in getOrCreateCart', async () => {
      prismaMock.cart.findUnique.mockResolvedValue(null);
      prismaMock.cart.create.mockResolvedValue({
        id: 'cart-g-new',
        guestId: 'guest-2',
        items: [],
      });

      const cart = await service.getOrCreateCart({ guestId: 'guest-2' });

      expect(cart.id).toBe('cart-g-new');
      expect(prismaMock.cart.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { guestId: 'guest-2' } }),
      );
    });
  });

  describe('addItem & updateItem stock validation', () => {
    const activeVariant = {
      id: 'var-1',
      sku: 'SKU-1',
      price: new Prisma.Decimal(25),
      trackInventory: true,
      stock: 5,
      inventoryLevels: [
        { onHand: 6, reserved: 2 }, // 4 available
        { onHand: 3, reserved: 1 }, // 2 available => max single-warehouse = 4
      ],
      product: {
        title: 'Shirt',
        status: ProductStatus.published,
        vendor: { status: VendorStatus.active, name: 'Shop' },
      },
    };

    it('rejects addItem when requested quantity exceeds max single-warehouse available stock', async () => {
      prismaMock.productVariant.findUnique.mockResolvedValue(activeVariant);

      await expect(
        service.addItem({ userId: 'u-1' }, 'var-1', 5),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prismaMock.cartItem.create).not.toHaveBeenCalled();
    });

    it('rejects addItem when existing cart quantity + new quantity exceeds available stock', async () => {
      prismaMock.productVariant.findUnique.mockResolvedValue(activeVariant);
      prismaMock.cart.findUnique.mockResolvedValue({
        id: 'cart-1',
        userId: 'u-1',
        items: [],
      });
      prismaMock.cartItem.findUnique.mockResolvedValue({
        id: 'ci-1',
        quantity: 3,
      });

      await expect(
        service.addItem({ userId: 'u-1' }, 'var-1', 2),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prismaMock.cartItem.update).not.toHaveBeenCalled();
    });

    it('creates cart item when stock is sufficient', async () => {
      prismaMock.productVariant.findUnique.mockResolvedValue(activeVariant);
      prismaMock.cart.findUnique.mockResolvedValue({
        id: 'cart-1',
        userId: 'u-1',
        items: [],
      });
      prismaMock.cartItem.findUnique.mockResolvedValue(null);

      await service.addItem({ userId: 'u-1' }, 'var-1', 3);

      expect(prismaMock.cartItem.create).toHaveBeenCalledWith({
        data: {
          cartId: 'cart-1',
          productVariantId: 'var-1',
          quantity: 3,
          priceAtAdd: activeVariant.price,
        },
      });
    });

    it('rejects updateItem when cart item does not belong to cart', async () => {
      prismaMock.cart.findUnique.mockResolvedValue({
        id: 'cart-1',
        userId: 'u-1',
        items: [],
      });
      prismaMock.cartItem.findFirst.mockResolvedValue(null);

      await expect(
        service.updateItem({ userId: 'u-1' }, 'ci-missing', 2),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects updateItem when new quantity exceeds available stock', async () => {
      prismaMock.cart.findUnique.mockResolvedValue({
        id: 'cart-1',
        userId: 'u-1',
        items: [],
      });
      prismaMock.cartItem.findFirst.mockResolvedValue({
        id: 'ci-1',
        variant: activeVariant,
      });

      await expect(
        service.updateItem({ userId: 'u-1' }, 'ci-1', 5),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prismaMock.cartItem.update).not.toHaveBeenCalled();
    });
  });

  describe('mergeCart', () => {
    it('merges guest items into user cart, clamps quantities, drops unavailable items, and returns warnings', async () => {
      // 1st call: getOrCreateCart({ userId }) -> userCart
      // 2nd call: guestCart lookup
      // 3rd call: final getCart({ userId })
      prismaMock.cart.findUnique
        .mockResolvedValueOnce({ id: 'user-cart-1', userId: 'u-1', items: [] })
        .mockResolvedValueOnce({
          id: 'guest-cart-1',
          guestId: 'g-1',
          items: [
            {
              id: 'gi-1',
              productVariantId: 'var-clamped',
              quantity: 4,
              variant: {
                id: 'var-clamped',
                sku: 'SKU-CLAMP',
                price: new Prisma.Decimal(19.99),
                trackInventory: true,
                stock: 5,
                inventoryLevels: [{ onHand: 5, reserved: 0 }],
                product: {
                  title: 'Limited Hat',
                  status: ProductStatus.published,
                  vendor: { status: VendorStatus.active },
                },
              },
            },
            {
              id: 'gi-2',
              productVariantId: 'var-oos',
              quantity: 2,
              variant: {
                id: 'var-oos',
                sku: 'SKU-OOS',
                price: new Prisma.Decimal(10),
                trackInventory: true,
                stock: 0,
                inventoryLevels: [{ onHand: 1, reserved: 1 }],
                product: {
                  title: 'Sold Out Mug',
                  status: ProductStatus.published,
                  vendor: { status: VendorStatus.active },
                },
              },
            },
          ],
        })
        .mockResolvedValueOnce({
          id: 'user-cart-1',
          userId: 'u-1',
          items: [{ productVariantId: 'var-clamped', quantity: 5 }],
        });

      // User already had 3 of var-clamped (3 + 4 = 7 -> clamped to 5), none of var-oos
      txMock.cartItem.findUnique
        .mockResolvedValueOnce({ id: 'ui-1', quantity: 3 })
        .mockResolvedValueOnce(null);

      const result = await service.mergeCart('u-1', 'g-1');

      expect(result.warnings).toHaveLength(2);
      expect(result.warnings[0]).toContain(
        '"Limited Hat" (SKU-CLAMP) quantity was adjusted from 7 to 5',
      );
      expect(result.warnings[1]).toContain(
        '"Sold Out Mug" (SKU-OOS) is currently out of stock or unavailable',
      );
      expect(txMock.cartItem.update).toHaveBeenCalledWith({
        where: { id: 'ui-1' },
        data: {
          quantity: 5,
          priceAtAdd: new Prisma.Decimal(19.99),
        },
      });
      expect(txMock.cart.delete).toHaveBeenCalledWith({
        where: { id: 'guest-cart-1' },
      });
    });

    it('returns empty warnings immediately when guest cart is empty', async () => {
      prismaMock.cart.findUnique
        .mockResolvedValueOnce({ id: 'user-cart-1', userId: 'u-1', items: [] })
        .mockResolvedValueOnce(null);

      const result = await service.mergeCart('u-1', 'g-empty');

      expect(result.warnings).toEqual([]);
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });
  });
});
