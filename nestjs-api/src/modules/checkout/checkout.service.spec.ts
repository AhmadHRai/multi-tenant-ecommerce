import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  CouponType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  ProductStatus,
  VendorStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PaymentsService } from '../payments/payments.service';
import { CheckoutService } from './checkout.service';

interface CheckoutTxMock {
  $queryRaw: jest.Mock;
  $executeRaw: jest.Mock;
  address: { findFirst: jest.Mock };
  cart: { findUnique: jest.Mock };
  coupon: { findMany: jest.Mock };
  vendorMember: { findMany: jest.Mock };
  checkoutSession: { create: jest.Mock };
  order: { create: jest.Mock };
  orderStatusHistory: { create: jest.Mock };
  orderItem: { createMany: jest.Mock };
  inventoryLevel: { update: jest.Mock; findMany: jest.Mock };
  productVariant: { update: jest.Mock };
  stockMovement: { createMany: jest.Mock };
  notification: { createMany: jest.Mock };
  cartItem: { deleteMany: jest.Mock };
}

function makeCartItem(overrides: {
  id: string;
  vendorId: string;
  vendorName?: string;
  vendorStatus?: VendorStatus;
  flatShippingFee?: number;
  productId?: string;
  productTitle?: string;
  productStatus?: ProductStatus;
  freeShipping?: boolean;
  variantId: string;
  sku?: string;
  price: number;
  costPrice?: number;
  quantity: number;
  trackInventory?: boolean;
  levelId?: string;
  warehouseId?: string;
}) {
  return {
    id: overrides.id,
    productVariantId: overrides.variantId,
    quantity: overrides.quantity,
    variant: {
      id: overrides.variantId,
      sku: overrides.sku ?? `SKU-${overrides.variantId}`,
      price: new Prisma.Decimal(overrides.price),
      costPrice: new Prisma.Decimal(overrides.costPrice ?? 5),
      trackInventory: overrides.trackInventory ?? true,
      inventoryLevels:
        overrides.trackInventory === false
          ? []
          : [
              {
                id: overrides.levelId ?? `lvl-${overrides.variantId}`,
                warehouseId:
                  overrides.warehouseId ?? `wh-${overrides.vendorId}`,
                warehouse: {
                  id: overrides.warehouseId ?? `wh-${overrides.vendorId}`,
                  code: 'MAIN',
                  isDefault: true,
                  createdAt: new Date('2025-01-01T00:00:00Z'),
                },
              },
            ],
      product: {
        id: overrides.productId ?? `prod-${overrides.variantId}`,
        title: overrides.productTitle ?? 'Widget',
        status: overrides.productStatus ?? ProductStatus.published,
        freeShipping: overrides.freeShipping ?? false,
        vendorId: overrides.vendorId,
        vendor: {
          id: overrides.vendorId,
          name: overrides.vendorName ?? `Vendor ${overrides.vendorId}`,
          status: overrides.vendorStatus ?? VendorStatus.active,
          flatShippingFee: new Prisma.Decimal(overrides.flatShippingFee ?? 10),
        },
      },
    },
  };
}

describe('CheckoutService', () => {
  let service: CheckoutService;
  let txMock: CheckoutTxMock;
  let prismaMock: {
    withRetry: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { log: jest.Mock };
  let paymentsServiceMock: {
    assertMethodAllowed: jest.Mock;
    createIntentInTx: jest.Mock;
  };

  const defaultAddress = {
    id: 'addr-1',
    userId: 'user-1',
    label: 'Home',
    fullName: 'Jane Doe',
    phone: '555-0100',
    line1: '123 Main St',
    line2: null,
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    country: 'US',
  };

  beforeEach(async () => {
    txMock = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      address: { findFirst: jest.fn().mockResolvedValue(defaultAddress) },
      cart: { findUnique: jest.fn() },
      coupon: { findMany: jest.fn().mockResolvedValue([]) },
      vendorMember: { findMany: jest.fn().mockResolvedValue([]) },
      checkoutSession: {
        create: jest.fn().mockResolvedValue({ id: 'sess-1' }),
      },
      order: { create: jest.fn() },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      orderItem: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      inventoryLevel: {
        update: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
      },
      productVariant: { update: jest.fn().mockResolvedValue({}) },
      stockMovement: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      notification: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      cartItem: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };

    prismaMock = {
      withRetry: jest.fn((fn: () => Promise<unknown>) => fn()),
      $transaction: jest.fn((cb: (tx: CheckoutTxMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };

    auditMock = { log: jest.fn().mockResolvedValue({}) };
    paymentsServiceMock = {
      assertMethodAllowed: jest.fn(),
      createIntentInTx: jest.fn().mockResolvedValue({
        id: 'pi-1',
        status: 'pending',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckoutService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
        { provide: PaymentsService, useValue: paymentsServiceMock },
      ],
    }).compile();

    service = module.get<CheckoutService>(CheckoutService);
  });

  it('rejects when shipping address is not found', async () => {
    txMock.address.findFirst.mockResolvedValue(null);

    await expect(
      service.placeOrder('user-1', { addressId: 'addr-missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects when cart is empty or missing', async () => {
    txMock.$queryRaw.mockResolvedValueOnce([]);
    txMock.cart.findUnique.mockResolvedValue({ id: 'cart-1', items: [] });

    await expect(
      service.placeOrder('user-1', { addressId: 'addr-1' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects when vendor is suspended/inactive', async () => {
    txMock.$queryRaw.mockResolvedValueOnce([{ id: 'cart-1' }]);
    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-1',
          vendorName: 'Suspended Shop',
          vendorStatus: VendorStatus.suspended,
          variantId: 'var-1',
          price: 50,
          quantity: 1,
        }),
      ],
    });

    await expect(
      service.placeOrder('user-1', { addressId: 'addr-1' }),
    ).rejects.toThrow('Vendor "Suspended Shop" is not active.');
  });

  it('rejects when product is not published', async () => {
    txMock.$queryRaw.mockResolvedValueOnce([{ id: 'cart-1' }]);
    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-1',
          productTitle: 'Archived Gadget',
          productStatus: ProductStatus.archived,
          variantId: 'var-1',
          price: 50,
          quantity: 1,
        }),
      ],
    });

    await expect(
      service.placeOrder('user-1', { addressId: 'addr-1' }),
    ).rejects.toThrow('Product "Archived Gadget" is no longer available.');
  });

  it('rejects when inventory stock is insufficient in any single warehouse', async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'cart-1' }])
      .mockResolvedValueOnce([
        {
          id: 'lvl-var-1',
          vendorId: 'vendor-1',
          variantId: 'var-1',
          warehouseId: 'wh-vendor-1',
          onHand: 5,
          reserved: 3,
          reorderPoint: 1,
        },
      ]);
    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-1',
          productTitle: 'Limited Shoe',
          variantId: 'var-1',
          sku: 'SHOE-1',
          price: 100,
          quantity: 4,
        }),
      ],
    });

    await expect(
      service.placeOrder('user-1', { addressId: 'addr-1' }),
    ).rejects.toThrow(
      'Insufficient stock in any single warehouse for "Limited Shoe" (SHOE-1). Max available: 2, requested: 4',
    );
    expect(txMock.order.create).not.toHaveBeenCalled();
  });

  it('validates and applies coupon discount atomically to the matching vendor order', async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'cart-1' }])
      .mockResolvedValueOnce([
        {
          id: 'lvl-var-1',
          vendorId: 'vendor-1',
          variantId: 'var-1',
          warehouseId: 'wh-vendor-1',
          onHand: 20,
          reserved: 0,
          reorderPoint: 2,
        },
      ])
      .mockResolvedValueOnce([{ id: 'var-1' }]);

    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-1',
          flatShippingFee: 10,
          variantId: 'var-1',
          price: 100,
          quantity: 2,
        }),
      ],
    });

    txMock.coupon.findMany.mockResolvedValue([
      {
        id: 'cpn-1',
        vendorId: 'vendor-1',
        code: 'SAVE20',
        type: CouponType.percentage,
        value: new Prisma.Decimal(20),
        minSubtotal: new Prisma.Decimal(100),
        startsAt: new Date(Date.now() - 60_000),
        expiresAt: new Date(Date.now() + 60_000),
        maxUses: 10,
        usesCount: 1,
        isActive: true,
      },
    ]);

    txMock.order.create.mockImplementation(
      (args: { data: { total: Prisma.Decimal; status: OrderStatus } }) =>
        Promise.resolve({
          id: 'order-1',
          ...args.data,
        }),
    );

    const result = await service.placeOrder('user-1', {
      addressId: 'addr-1',
      paymentMethod: PaymentMethod.cod,
      couponCodes: ['SAVE20'],
    });

    expect(result.orders).toHaveLength(1);
    expect(txMock.$executeRaw).toHaveBeenCalledTimes(1);
    // subtotal = 200, 20% discount = 40, shipping = 10 => total = 170
    expect(txMock.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          vendorId: 'vendor-1',
          couponId: 'cpn-1',
          status: OrderStatus.confirmed,
          paymentStatus: PaymentStatus.pending,
          subtotal: new Prisma.Decimal(200),
          discountAmount: new Prisma.Decimal(40),
          shippingFee: new Prisma.Decimal(10),
          total: new Prisma.Decimal(170),
        }) as unknown,
      }),
    );
    expect(paymentsServiceMock.createIntentInTx).toHaveBeenCalledWith(txMock, {
      checkoutSessionId: 'sess-1',
      userId: 'user-1',
      method: PaymentMethod.cod,
      amount: new Prisma.Decimal(170),
    });
  });

  it('rejects when coupon atomic claim affects 0 rows (usage limit reached)', async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'cart-1' }])
      .mockResolvedValueOnce([
        {
          id: 'lvl-var-1',
          vendorId: 'vendor-1',
          variantId: 'var-1',
          warehouseId: 'wh-vendor-1',
          onHand: 10,
          reserved: 0,
          reorderPoint: 1,
        },
      ]);
    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-1',
          variantId: 'var-1',
          price: 50,
          quantity: 1,
        }),
      ],
    });
    txMock.coupon.findMany.mockResolvedValue([
      {
        id: 'cpn-1',
        vendorId: 'vendor-1',
        code: 'MAXED',
        type: CouponType.fixed,
        value: new Prisma.Decimal(5),
        minSubtotal: null,
        startsAt: null,
        expiresAt: null,
        maxUses: 1,
        usesCount: 1,
        isActive: true,
      },
    ]);
    txMock.$executeRaw.mockResolvedValue(0);

    await expect(
      service.placeOrder('user-1', {
        addressId: 'addr-1',
        couponCodes: ['MAXED'],
      }),
    ).rejects.toThrow(
      'Coupon "MAXED" has reached its usage limit or is inactive',
    );
    expect(txMock.order.create).not.toHaveBeenCalled();
  });

  it('splits multi-vendor cart into separate vendor orders under one checkout session', async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'cart-1' }])
      .mockResolvedValueOnce([
        {
          id: 'lvl-var-a',
          vendorId: 'vendor-a',
          variantId: 'var-a',
          warehouseId: 'wh-vendor-a',
          onHand: 10,
          reserved: 0,
          reorderPoint: 1,
        },
        {
          id: 'lvl-var-b',
          vendorId: 'vendor-b',
          variantId: 'var-b',
          warehouseId: 'wh-vendor-b',
          onHand: 10,
          reserved: 0,
          reorderPoint: 1,
        },
      ])
      .mockResolvedValueOnce([{ id: 'var-a' }, { id: 'var-b' }]);

    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-b',
          flatShippingFee: 15,
          variantId: 'var-b',
          price: 40,
          quantity: 2,
        }),
        makeCartItem({
          id: 'ci-2',
          vendorId: 'vendor-a',
          flatShippingFee: 5,
          variantId: 'var-a',
          price: 30,
          quantity: 1,
        }),
      ],
    });

    let orderSeq = 0;
    txMock.order.create.mockImplementation(
      (args: { data: { vendorId: string; total: Prisma.Decimal } }) => {
        orderSeq += 1;
        return Promise.resolve({
          id: `order-${orderSeq}`,
          ...args.data,
        });
      },
    );

    const result = await service.placeOrder('user-1', {
      addressId: 'addr-1',
      paymentMethod: PaymentMethod.cod,
    });

    expect(result.checkoutSessionId).toBe('sess-1');
    expect(result.orders).toHaveLength(2);
    expect(txMock.order.create).toHaveBeenCalledTimes(2);
    // vendor-a: 30 + 5 = 35; vendor-b: 80 + 15 = 95 => session total = 130
    expect(paymentsServiceMock.createIntentInTx).toHaveBeenCalledWith(txMock, {
      checkoutSessionId: 'sess-1',
      userId: 'user-1',
      method: PaymentMethod.cod,
      amount: new Prisma.Decimal(130),
    });
    expect(txMock.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { cartId: 'cart-1' },
    });
  });

  it('aborts transaction and does not clear cart when payment intent creation fails', async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'cart-1' }])
      .mockResolvedValueOnce([
        {
          id: 'lvl-var-1',
          vendorId: 'vendor-1',
          variantId: 'var-1',
          warehouseId: 'wh-vendor-1',
          onHand: 10,
          reserved: 0,
          reorderPoint: 1,
        },
      ])
      .mockResolvedValueOnce([{ id: 'var-1' }]);

    txMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [
        makeCartItem({
          id: 'ci-1',
          vendorId: 'vendor-1',
          variantId: 'var-1',
          price: 25,
          quantity: 1,
        }),
      ],
    });
    txMock.order.create.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.confirmed,
      total: new Prisma.Decimal(35),
    });
    paymentsServiceMock.createIntentInTx.mockRejectedValue(
      new Error('Payment gateway unavailable'),
    );

    await expect(
      service.placeOrder('user-1', { addressId: 'addr-1' }),
    ).rejects.toThrow('Payment gateway unavailable');
    expect(txMock.cartItem.deleteMany).not.toHaveBeenCalled();
  });
});
