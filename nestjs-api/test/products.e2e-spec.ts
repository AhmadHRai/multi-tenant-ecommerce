import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Products & Attributes Flow (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let vendorOwnerToken: string;
  let vendorId: string;
  let categoryId: string;
  let createdProductId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    // Login as admin
    const adminRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'admin@platform.local', password: 'Admin1234!' });
    adminToken = (adminRes.body as { access_token: string }).access_token;

    // Login as vendor owner
    const vendorRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'vendor@example.local', password: 'Vendor1234!' });
    vendorOwnerToken = (vendorRes.body as { access_token: string })
      .access_token;

    const vendor = await prisma.vendor.findUnique({
      where: { slug: 'demo-store' },
    });
    vendorId = vendor!.id;

    const category = await prisma.category.findUnique({
      where: { slug: 'clothing' },
    });
    categoryId = category!.id;
  });

  afterAll(async () => {
    if (createdProductId) {
      await prisma.productVariant.deleteMany({
        where: { productId: createdProductId },
      });
      await prisma.product.deleteMany({ where: { id: createdProductId } });
    }
    await app.close();
  });

  describe('Attributes', () => {
    it('should allow anyone to get attributes', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/attributes')
        .expect(200);

      const body = res.body as {
        data: Array<{ id: string; name: string }>;
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      };
      expect(Array.isArray(body.data)).toBeTruthy();
      expect(body.meta.total).toBeGreaterThanOrEqual(1);
      expect(body.data.some((a) => a.name === 'Size')).toBeTruthy();
    });

    it('should allow admin to create an attribute', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/attributes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Fabric' })
        .expect(201);

      const body = res.body as { name: string; id: string };
      expect(body.name).toBe('Fabric');

      // Cleanup
      await prisma.attributeDefinition.delete({ where: { id: body.id } });
    });
  });

  describe('Products (Vendor)', () => {
    it('should allow vendor owner to create a product', async () => {
      const res = await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/products`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          categoryId: categoryId,
          title: 'Test E2E Product',
          description: 'A product created during E2E tests',
          variants: [
            {
              sku: `TEST-SKU-${Date.now()}`,
              price: 19.99,
              stock: 10,
              attributes: { Size: 'M' },
              isDefault: true,
            },
          ],
        })
        .expect(201);

      const body = res.body as {
        title: string;
        variants: Array<Record<string, unknown>>;
        id: string;
      };
      expect(body.title).toBe('Test E2E Product');
      expect(body.variants.length).toBe(1);
      createdProductId = body.id;
    });

    it('should retrieve vendor products', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/products`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(200);

      const body = res.body as { data: Array<{ id: string }> };
      expect(Array.isArray(body.data)).toBeTruthy();
      expect(body.data.some((p) => p.id === createdProductId)).toBeTruthy();
    });

    it('should soft-delete a product', async () => {
      await request(app.getHttpServer())
        .delete(`/v1/vendors/${vendorId}/products/${createdProductId}`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(200);

      const dbProduct = await prisma.product.findUnique({
        where: { id: createdProductId },
      });
      expect(dbProduct!.status).toBe('archived');
    });
  });

  describe('Products (Public)', () => {
    it('should list public products', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/products')
        .expect(200);

      const body = res.body as { data: Array<{ id: string }> };
      expect(Array.isArray(body.data)).toBeTruthy();
      // Archived product should not be here
      expect(body.data.some((p) => p.id === createdProductId)).toBeFalsy();
    });

    it('should list products by vendor slug', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/products/vendor/demo-store')
        .expect(200);

      const body = res.body as { data: Array<Record<string, unknown>> };
      expect(Array.isArray(body.data)).toBeTruthy();
    });
  });
});
