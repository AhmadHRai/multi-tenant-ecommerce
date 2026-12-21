import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';
import {
  OrderStatus,
  PaymentStatus,
  StockMovementReason,
  CouponType,
} from '@prisma/client';

interface LoginResponse {
  access_token: string;
}

interface AddressResponse {
  id: string;
  isDefault: boolean;
  label: string;
}

interface OrderResponse {
  id: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: number;
}

interface CheckoutResponse {
  checkoutSessionId: string;
  orders: OrderResponse[];
}

interface OrderWithHistory extends OrderResponse {
  statusHistory: unknown[];
}

interface StockMovementResponse {
  changeOnHand: number;
}

describe('Checkout & Orders Flow (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let buyerToken: string;
  let vendorToken: string;
  let buyerId: string;
  let vendorId: string;
  let variantId: string;
  let couponId: string;
  let couponCode: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);

    // Retrieve seeded variant
    const variant = await prisma.productVariant.findFirst({
      where: { sku: 'TSHIRT-S-WHITE' },
      include: { product: true },
    });
    if (!variant) {
      throw new Error('Seed data missing for product variant TSHIRT-S-WHITE');
    }
    variantId = variant.id;
    vendorId = variant.product.vendorId;

    // Login as buyer to get token
    const loginBuyerRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'buyer@example.local',
        password: 'Buyer1234!',
      })
      .expect(200);
    buyerToken = (loginBuyerRes.body as LoginResponse).access_token;

    // Login as vendor owner to get token
    const loginVendorRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'vendor@example.local',
        password: 'Vendor1234!',
      })
      .expect(200);
    vendorToken = (loginVendorRes.body as LoginResponse).access_token;

    const buyerUser = await prisma.user.findUnique({
      where: { email: 'buyer@example.local' },
    });
    buyerId = buyerUser!.id;

    // Create a coupon code for the test
    couponCode = `SAVE10-${Date.now()}`;
    const coupon = await prisma.coupon.create({
      data: {
        vendorId,
        code: couponCode,
        type: CouponType.percentage,
        value: 10,
        isActive: true,
      },
    });
    couponId = coupon.id;
  });

  afterAll(async () => {
    // Clean up created data to avoid leaking state
    if (buyerId) {
      await prisma.orderItem.deleteMany({
        where: { order: { userId: buyerId } },
      });
      await prisma.orderStatusHistory.deleteMany({
        where: { order: { userId: buyerId } },
      });
      await prisma.order.deleteMany({ where: { userId: buyerId } });
      await prisma.checkoutSession.deleteMany({ where: { userId: buyerId } });
      await prisma.address.deleteMany({ where: { userId: buyerId } });
      await prisma.cart.deleteMany({ where: { userId: buyerId } });
      await prisma.notification.deleteMany({ where: { userId: buyerId } });
    }
    if (couponId) {
      await prisma.coupon.deleteMany({ where: { id: couponId } });
    }

    await app.close();
  });

  describe('Address Management Flow', () => {
    let firstAddressId: string;
    let secondAddressId: string;

    it('should create a first address and make it default', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/addresses')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          label: 'Home',
          fullName: 'Jane Buyer',
          phone: '1234567890',
          line1: '123 Main St',
          city: 'Anytown',
          state: 'State',
          postalCode: '12345',
          country: 'US',
          isDefault: true,
        })
        .expect(201);

      const body = res.body as AddressResponse;
      expect(body.label).toBe('Home');
      expect(body.isDefault).toBe(true);
      firstAddressId = body.id;
    });

    it('should create a second address as non-default', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/addresses')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          label: 'Work',
          fullName: 'Jane Buyer',
          phone: '0987654321',
          line1: '456 Office Rd',
          city: 'Anytown',
          state: 'State',
          postalCode: '54321',
          country: 'US',
        })
        .expect(201);

      const body = res.body as AddressResponse;
      expect(body.label).toBe('Work');
      expect(body.isDefault).toBe(false);
      secondAddressId = body.id;
    });

    it('should update the second address to be default and clear the first default', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/addresses/${secondAddressId}`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ isDefault: true })
        .expect(200);

      const first = await prisma.address.findUnique({
        where: { id: firstAddressId },
      });
      const second = await prisma.address.findUnique({
        where: { id: secondAddressId },
      });

      expect(first!.isDefault).toBe(false);
      expect(second!.isDefault).toBe(true);
    });

    it('should set default on another address when current default is deleted', async () => {
      await request(app.getHttpServer())
        .delete(`/v1/addresses/${secondAddressId}`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const defaults = await prisma.address.findMany({
        where: { userId: buyerId, isDefault: true },
      });
      expect(defaults.length).toBe(1);
    });
  });

  describe('Checkout Pipeline Flow', () => {
    let activeAddressId: string;

    beforeAll(async () => {
      // Find default address
      const address = await prisma.address.findFirst({
        where: { userId: buyerId, isDefault: true },
      });
      activeAddressId = address!.id;
    });

    it('should fail checkout with empty cart', async () => {
      await request(app.getHttpServer())
        .post('/v1/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('Idempotency-Key', `empty-checkout-${Date.now()}`)
        .send({
          addressId: activeAddressId,
        })
        .expect(400);
    });

    it('should successfully place order and decrement stock, clear cart, update coupon count', async () => {
      // 1. Add item to cart
      await request(app.getHttpServer())
        .post('/v1/cart/items')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          productVariantId: variantId,
          quantity: 2,
        })
        .expect(201);

      // Check stock before
      const variantBefore = await prisma.productVariant.findUnique({
        where: { id: variantId },
      });
      const stockBefore = variantBefore!.stock;

      // 2. Perform checkout
      const res = await request(app.getHttpServer())
        .post('/v1/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('Idempotency-Key', `checkout-${Date.now()}`)
        .send({
          addressId: activeAddressId,
          couponCodes: [couponCode],
        })
        .expect(201);

      expect(res.body).toHaveProperty('checkoutSessionId');
      expect(res.body).toHaveProperty('paymentIntent');
      const checkoutBody = res.body as CheckoutResponse & {
        paymentIntent: { method: string; status: string };
      };
      expect(checkoutBody.paymentIntent.method).toBe('cod');
      expect(checkoutBody.paymentIntent.status).toBe('requires_payment');
      expect(checkoutBody.orders.length).toBe(1);

      const order = checkoutBody.orders[0];
      expect(order).toBeDefined();
      expect(order!.status).toBe(OrderStatus.confirmed);
      expect(order!.paymentStatus).toBe(PaymentStatus.pending);

      // Check stock after
      const variantAfter = await prisma.productVariant.findUnique({
        where: { id: variantId },
      });
      expect(variantAfter!.stock).toBe(stockBefore - 2);

      // Check stock movement is logged
      const movement = await prisma.stockMovement.findFirst({
        where: { variantId, reason: StockMovementReason.purchase_reserve },
      });
      expect(movement).toBeDefined();

      // Check cart is cleared
      const cart = await prisma.cart.findUnique({
        where: { userId: buyerId },
        include: { items: true },
      });
      expect(cart!.items.length).toBe(0);

      // Check coupon usesCount
      const coupon = await prisma.coupon.findUnique({
        where: { id: couponId },
      });
      expect(coupon!.usesCount).toBe(1);
    });
  });

  describe('Order Lifecycle & Transitions Flow', () => {
    let orderId: string;

    beforeAll(async () => {
      const order = await prisma.order.findFirst({
        where: { userId: buyerId },
        orderBy: { createdAt: 'desc' },
      });
      orderId = order!.id;
    });

    it('should allow buyer to get order history', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/orders')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const body = res.body as { data: unknown[] };
      expect(body.data.length).toBeGreaterThan(0);
    });

    it('should allow buyer to get order details', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const orderDetail = res.body as OrderWithHistory;
      expect(orderDetail.id).toBe(orderId);
      expect(orderDetail.statusHistory.length).toBeGreaterThan(0);
    });

    it('should allow vendor to get their orders', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/orders`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .expect(200);

      const vendorOrders = res.body as { data: unknown[] };
      expect(vendorOrders.data.length).toBeGreaterThan(0);
    });

    it('should transition status confirmed -> shipped -> delivered', async () => {
      // 1. confirmed -> shipped
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({ status: OrderStatus.shipped })
        .expect(200);

      // 2. shipped -> delivered
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({ status: OrderStatus.delivered })
        .expect(200);

      const order = await prisma.order.findUnique({ where: { id: orderId } });
      expect(order!.status).toBe(OrderStatus.delivered);
    });

    it('should allow buyer to request return', async () => {
      await request(app.getHttpServer())
        .post(`/v1/orders/${orderId}/return`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(201);

      const order = await prisma.order.findUnique({ where: { id: orderId } });
      expect(order!.status).toBe(OrderStatus.return_requested);
    });

    it('should allow vendor to approve return with restock and refund', async () => {
      const variantBefore = await prisma.productVariant.findUnique({
        where: { id: variantId },
      });
      const stockBefore = variantBefore!.stock;

      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({ status: OrderStatus.return_approved, restock: true })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({ status: OrderStatus.refunded })
        .expect(200);

      const order = await prisma.order.findUnique({ where: { id: orderId } });
      expect(order!.status).toBe(OrderStatus.refunded);
      expect(order!.paymentStatus).toBe(PaymentStatus.refunded);

      // Verify restock incremented stock
      const variantAfter = await prisma.productVariant.findUnique({
        where: { id: variantId },
      });
      expect(variantAfter!.stock).toBe(stockBefore + 2);
    });
  });

  describe('Inventory Management Audit Flow', () => {
    it('should allow vendor to adjust stock and view movements', async () => {
      const variantBefore = await prisma.productVariant.findUnique({
        where: { id: variantId },
      });
      const stockBefore = variantBefore!.stock;

      await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/inventory/adjust`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({
          variantId,
          change: 10,
          reason: StockMovementReason.correction,
          note: 'Stock taking correction',
        })
        .expect(201);

      const variantAfter = await prisma.productVariant.findUnique({
        where: { id: variantId },
      });
      expect(variantAfter!.stock).toBe(stockBefore + 10);

      const resMovements = await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/inventory/movements/${variantId}`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .expect(200);

      const movements = resMovements.body as { data: StockMovementResponse[] };
      expect(movements.data.length).toBeGreaterThan(0);
      expect(movements.data[0]?.changeOnHand).toBe(10);
    });
  });
});
