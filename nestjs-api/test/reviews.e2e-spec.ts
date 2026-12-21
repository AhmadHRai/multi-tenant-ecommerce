import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

interface LoginResponse {
  access_token: string;
}
interface ReviewResponse {
  id: string;
  rating: number;
}
interface AggregateResponse {
  averageRating: number;
  totalCount: number;
}

describe('ReviewsModule (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let buyerToken: string;
  let vendorToken: string;
  let buyerId: string;
  let vendorId: string;
  let productId: string;
  let orderItemId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);

    const buyer = await prisma.user.findFirst({
      where: { email: 'buyer@example.local' },
    });
    const buyerRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'buyer@example.local',
        password: 'Buyer1234!',
      });
    const buyerBody = buyerRes.body as LoginResponse;
    buyerToken = buyerBody.access_token;
    buyerId = buyer?.id || '';

    const vendorRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'vendor@example.local',
        password: 'Vendor1234!',
      });
    const vendorBody = vendorRes.body as LoginResponse;
    vendorToken = vendorBody.access_token;

    const vendor = await prisma.vendor.findFirst({
      where: { slug: 'demo-store' },
    });
    vendorId = vendor?.id || '';

    const product = await prisma.product.findFirst({ where: { vendorId } });
    productId = product?.id || '';
    const variant = await prisma.productVariant.findFirst({
      where: { productId },
    });

    await prisma.review.deleteMany();

    // Mock a delivered order item for reviews
    const session = await prisma.checkoutSession.create({
      data: {
        userId: buyerId,
        shippingAddressSnapshot: {},
      },
    });

    const order = await prisma.order.create({
      data: {
        checkoutSessionId: session.id,
        vendorId,
        userId: buyerId,
        status: 'delivered',
        paymentStatus: 'paid',
        subtotal: 100,
        shippingFee: 0,
        total: 100,
        shippingAddressSnapshot: {},
      },
    });

    const item = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productVariantId: variant?.id || '',
        quantity: 1,
        unitPriceAtPurchase: 100,
      },
    });
    orderItemId = item.id;
  });

  afterAll(async () => {
    await prisma.review.deleteMany({
      where: { orderItemId },
    });
    await prisma.orderItem.deleteMany({
      where: { id: orderItemId },
    });
    await prisma.order.deleteMany({
      where: { userId: buyerId },
    });
    await prisma.checkoutSession.deleteMany({
      where: { userId: buyerId },
    });
    await app.close();
  });

  it('should allow buyer to review a delivered product', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/reviews')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        productId,
        orderItemId,
        rating: 5,
        title: 'Great product',
        body: 'Loved it!',
      })
      .expect((res) => {
        if (res.status !== 201) console.error(res.body);
      })
      .expect(201);

    const body = res.body as ReviewResponse;
    expect(body.id).toBeDefined();
    expect(body.rating).toBe(5);
  });

  it('should reject review if orderItem does not belong to user', async () => {
    await request(app.getHttpServer())
      .post('/v1/reviews')
      .set('Authorization', `Bearer ${vendorToken}`) // Vendor is not the buyer
      .send({
        productId,
        orderItemId,
        rating: 4,
      })
      .expect(400); // Bad request or forbidden
  });

  it('should compute product aggregates correctly', async () => {
    const res = await request(app.getHttpServer())
      .get(`/v1/reviews/products/${productId}/aggregates`)
      .expect(200);

    const body = res.body as AggregateResponse;
    expect(body.averageRating).toBe(5);
    expect(body.totalCount).toBe(1);
  });
});
