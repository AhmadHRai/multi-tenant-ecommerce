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
interface CouponResponse {
  id: string;
  code: string;
  isActive: boolean;
}
interface ErrorResponse {
  message: string | string[];
}

describe('CouponsModule (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let vendorToken: string;
  let vendorId: string;
  let couponId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);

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

    await prisma.coupon.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should allow vendor to create a coupon', async () => {
    const res = await request(app.getHttpServer())
      .post(`/v1/vendors/${vendorId}/coupons`)
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({
        code: 'SUMMER20',
        type: 'percentage',
        value: 20,
        minSubtotal: 50,
      })
      .expect(201);

    const body = res.body as CouponResponse;
    expect(body.id).toBeDefined();
    expect(body.code).toBe('SUMMER20');
    couponId = body.id;
  });

  it('should validate coupon successfully for buyer', async () => {
    const res = await request(app.getHttpServer())
      .post(`/v1/coupons/apply/${vendorId}`)
      .query({ subtotal: '100' })
      .send({ code: 'SUMMER20' })
      .expect(201);

    const body = res.body as CouponResponse;
    expect(body.id).toBe(couponId);
    expect(body.isActive).toBe(true);
  });

  it('should reject coupon if minSubtotal is not met', async () => {
    const res = await request(app.getHttpServer())
      .post(`/v1/coupons/apply/${vendorId}`)
      .query({ subtotal: '20' })
      .send({ code: 'SUMMER20' })
      .expect(400);

    const body = res.body as ErrorResponse;
    expect(body.message).toContain('Subtotal must be at least');
  });
});
