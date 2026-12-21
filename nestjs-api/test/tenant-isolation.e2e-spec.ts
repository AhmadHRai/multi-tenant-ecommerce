import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { CouponType, Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { TenantIsolationError } from '../src/common/prisma/tenant-prisma';

describe('Multi-Tenant Isolation & Per-Vendor SKU Uniqueness (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let vendorAToken: string;
  let vendorBToken: string;
  let vendorAId: string;
  let vendorBId: string;
  let categoryId: string;

  const runId = Date.now().toString(36);
  const sharedSku = `SHARED-SKU-${runId}`;
  const createdProductIds: string[] = [];
  const createdCouponIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const [loginA, loginB] = await Promise.all([
      request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'vendor@example.local', password: 'Vendor1234!' })
        .expect(200),
      request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'atelier@example.local', password: 'Vendor1234!' })
        .expect(200),
    ]);

    vendorAToken = (loginA.body as { access_token: string }).access_token;
    vendorBToken = (loginB.body as { access_token: string }).access_token;

    const [vendorA, vendorB, category] = await Promise.all([
      prisma.vendor.findUniqueOrThrow({ where: { slug: 'demo-store' } }),
      prisma.vendor.findUniqueOrThrow({ where: { slug: 'nordic-atelier' } }),
      prisma.category.findFirstOrThrow(),
    ]);

    vendorAId = vendorA.id;
    vendorBId = vendorB.id;
    categoryId = category.id;
  });

  afterAll(async () => {
    if (createdCouponIds.length > 0) {
      await prisma.coupon.deleteMany({
        where: { id: { in: createdCouponIds } },
      });
    }
    if (createdProductIds.length > 0) {
      await prisma.inventoryLevel.deleteMany({
        where: { variant: { productId: { in: createdProductIds } } },
      });
      await prisma.productVariant.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await prisma.product.deleteMany({
        where: { id: { in: createdProductIds } },
      });
    }
    await app.close();
  });

  it('allows two different vendors to create the exact same SKU without leaking or colliding', async () => {
    const resA = await request(app.getHttpServer())
      .post(`/v1/vendors/${vendorAId}/products`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .send({
        categoryId,
        title: `Vendor A Shared SKU Product ${runId}`,
        description: 'Testing per-vendor SKU scoping on Vendor A',
        variants: [{ sku: sharedSku, price: 25, stock: 10, isDefault: true }],
      })
      .expect(201);

    const productA = resA.body as {
      id: string;
      variants: Array<{ sku: string }>;
    };
    createdProductIds.push(productA.id);
    expect(productA.variants[0]?.sku).toBe(sharedSku);

    const resB = await request(app.getHttpServer())
      .post(`/v1/vendors/${vendorBId}/products`)
      .set('Authorization', `Bearer ${vendorBToken}`)
      .send({
        categoryId,
        title: `Vendor B Shared SKU Product ${runId}`,
        description: 'Testing per-vendor SKU scoping on Vendor B',
        variants: [{ sku: sharedSku, price: 35, stock: 5, isDefault: true }],
      })
      .expect(201);

    const productB = resB.body as {
      id: string;
      variants: Array<{ sku: string }>;
    };
    createdProductIds.push(productB.id);
    expect(productB.variants[0]?.sku).toBe(sharedSku);
  });

  it('returns 409 Conflict when the same vendor reuses an existing SKU or submits duplicate SKUs in one payload', async () => {
    await request(app.getHttpServer())
      .post(`/v1/vendors/${vendorAId}/products`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .send({
        categoryId,
        title: `Vendor A Duplicate SKU ${runId}`,
        description: 'Should fail with 409',
        variants: [{ sku: sharedSku, price: 20, stock: 3, isDefault: true }],
      })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/v1/vendors/${vendorAId}/products`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .send({
        categoryId,
        title: `Vendor A Intra-Payload Duplicate ${runId}`,
        description: 'Should fail with 409',
        variants: [
          { sku: `DUP-IN-${runId}`, price: 10, stock: 1, isDefault: true },
          { sku: `DUP-IN-${runId}`, price: 12, stock: 1, isDefault: false },
        ],
      })
      .expect(409);
  });

  it('enforces fail-closed PrismaService.forVendor() isolation against live Postgres', async () => {
    const productBId = createdProductIds[1];
    expect(productBId).toBeDefined();

    const couponB = await prisma.forVendor(vendorBId).coupon.create({
      data: {
        vendorId: vendorBId,
        code: `ISO-${runId.toUpperCase()}`,
        type: CouponType.fixed,
        value: new Prisma.Decimal('5.00'),
      },
    });
    createdCouponIds.push(couponB.id);

    const dbA = prisma.forVendor(vendorAId);

    // Cross-tenant findUnique by UUID returns null
    await expect(
      dbA.product.findUnique({ where: { id: productBId } }),
    ).resolves.toBeNull();
    await expect(
      dbA.coupon.findUnique({ where: { id: couponB.id } }),
    ).resolves.toBeNull();

    // Cross-tenant findMany returns empty
    await expect(
      dbA.product.findMany({ where: { id: productBId } }),
    ).resolves.toEqual([]);

    // Cross-tenant update / delete fail atomically at SQL WHERE clause (P2025)
    await expect(
      dbA.product.update({
        where: { id: productBId },
        data: { title: 'Tampered' },
      }),
    ).rejects.toMatchObject({ code: 'P2025' });

    await expect(
      dbA.product.delete({ where: { id: productBId } }),
    ).rejects.toMatchObject({ code: 'P2025' });

    // Explicit cross-tenant compound key throws TenantIsolationError
    await expect(
      dbA.productVariant.findUnique({
        where: {
          vendorId_sku: {
            vendorId: vendorBId,
            sku: sharedSku,
          },
        },
      }),
    ).rejects.toBeInstanceOf(TenantIsolationError);

    // Interactive vendorTransaction also enforces isolation
    await prisma.vendorTransaction(vendorAId, async (tx) => {
      const crossProduct = await tx.product.findUnique({
        where: { id: productBId },
      });
      expect(crossProduct).toBeNull();
    });
  });

  it('blocks Vendor A from reading, updating, or deleting Vendor B resources over HTTP', async () => {
    const productBId = createdProductIds[1];
    const couponBId = createdCouponIds[0];

    await request(app.getHttpServer())
      .get(`/v1/vendors/${vendorAId}/products/${productBId}`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/v1/vendors/${vendorAId}/products/${productBId}`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .send({ title: 'Cross-tenant edit attempt' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/v1/vendors/${vendorAId}/products/${productBId}`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/v1/vendors/${vendorAId}/coupons/${couponBId}`)
      .set('Authorization', `Bearer ${vendorAToken}`)
      .expect(404);
  });
});
