import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

interface LoginResponse {
  access_token: string;
}
interface CartItemResponse {
  id: string;
  productVariantId: string;
  quantity: number;
  priceAtAdd: string | number;
}
interface CartResponse {
  id: string;
  items: CartItemResponse[];
}
interface ErrorResponse {
  message: string;
}
interface WishlistItemResponse {
  id: string;
  productVariantId: string;
  variant: { sku: string };
}

describe('Cart & Wishlist Flow (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let buyerToken: string;
  let variantId: string;
  const guestId = `guest-${Date.now()}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);

    // Get a seeded product variant (e.g. TSHIRT-S-WHITE)
    const variant = await prisma.productVariant.findFirst({
      where: { sku: 'TSHIRT-S-WHITE' },
    });
    if (!variant) {
      throw new Error('Seed data missing for product variant TSHIRT-S-WHITE');
    }
    variantId = variant.id;

    // Login as buyer to get token
    const loginRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'buyer@example.local',
        password: 'Buyer1234!',
      })
      .expect(200);

    const loginBody = loginRes.body as LoginResponse;
    buyerToken = loginBody.access_token;
  });

  afterAll(async () => {
    // Clean up any cart or wishlist items created by the test
    const buyerUser = await prisma.user.findUnique({
      where: { email: 'buyer@example.local' },
    });
    if (buyerUser) {
      await prisma.cart.deleteMany({ where: { userId: buyerUser.id } });
      await prisma.wishlistItem.deleteMany({ where: { userId: buyerUser.id } });
    }
    await prisma.cart.deleteMany({ where: { guestId } });

    await app.close();
  });

  describe('Guest Cart Flow', () => {
    it('should retrieve or create an empty guest cart', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/cart')
        .set('x-guest-id', guestId)
        .expect(200);

      const body = res.body as CartResponse;
      expect(body).toHaveProperty('id');
      expect(body.items).toEqual([]);
    });

    it('should fail to add item with quantity exceeding stock', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/cart/items')
        .set('x-guest-id', guestId)
        .send({
          productVariantId: variantId,
          quantity: 1000,
        })
        .expect(400);

      const body = res.body as ErrorResponse;
      expect(body.message).toContain('left in stock');
    });

    it('should add item to guest cart successfully', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/cart/items')
        .set('x-guest-id', guestId)
        .send({
          productVariantId: variantId,
          quantity: 2,
        })
        .expect(201);

      const body = res.body as CartResponse;
      expect(body.items.length).toBe(1);
      expect(body.items[0]?.productVariantId).toBe(variantId);
      expect(body.items[0]?.quantity).toBe(2);
      expect(body.items[0]?.priceAtAdd).toBeDefined();
    });

    it('should update guest cart item quantity', async () => {
      const cartRes = await request(app.getHttpServer())
        .get('/v1/cart')
        .set('x-guest-id', guestId)
        .expect(200);

      const cartBody = cartRes.body as CartResponse;
      const itemId = cartBody.items[0]!.id;

      const res = await request(app.getHttpServer())
        .patch(`/v1/cart/items/${itemId}`)
        .set('x-guest-id', guestId)
        .send({
          quantity: 5,
        })
        .expect(200);

      const body = res.body as CartResponse;
      expect(body.items[0]?.quantity).toBe(5);
    });
  });

  describe('User Cart Flow & Merge', () => {
    it('should retrieve or create empty user cart', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/cart')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const body = res.body as CartResponse;
      expect(body.items).toEqual([]);
    });

    it('should merge guest cart into user cart', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/cart/merge')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          guestId: guestId,
        })
        .expect(200);

      const body = res.body as { cart: CartResponse; warnings: string[] };
      expect(body.cart.items.length).toBe(1);
      expect(body.cart.items[0]?.productVariantId).toBe(variantId);
      expect(body.cart.items[0]?.quantity).toBe(5); // should carry guest cart quantity
    });

    it('should delete the guest cart after merging', async () => {
      const dbGuestCart = await prisma.cart.findUnique({
        where: { guestId },
      });
      expect(dbGuestCart).toBeNull();
    });

    it('should remove item from user cart', async () => {
      const cartRes = await request(app.getHttpServer())
        .get('/v1/cart')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const cartBody = cartRes.body as CartResponse;
      const itemId = cartBody.items[0]!.id;

      const res = await request(app.getHttpServer())
        .delete(`/v1/cart/items/${itemId}`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const body = res.body as CartResponse;
      expect(body.items).toEqual([]);
    });
  });

  describe('Wishlist Flow', () => {
    it('should add item to wishlist', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          productVariantId: variantId,
        })
        .expect(201);

      const body = res.body as WishlistItemResponse;
      expect(body).toHaveProperty('id');
      expect(body.productVariantId).toBe(variantId);
    });

    it('should retrieve user wishlist', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const body = res.body as { data: WishlistItemResponse[] };
      expect(body.data.length).toBe(1);
      expect(body.data[0]?.productVariantId).toBe(variantId);
      expect(body.data[0]?.variant.sku).toBe('TSHIRT-S-WHITE');
    });

    it('should remove item from wishlist', async () => {
      await request(app.getHttpServer())
        .delete(`/v1/wishlist/${variantId}`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const res = await request(app.getHttpServer())
        .get('/v1/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const body = res.body as { data: WishlistItemResponse[] };
      expect(body.data).toEqual([]);
    });
  });
});
