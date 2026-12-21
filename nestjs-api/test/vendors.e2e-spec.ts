import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Vendors Flow (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let buyerToken: string;
  let vendorOwnerToken: string;
  let vendorId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    // Login as buyer
    const buyerRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'buyer@example.local', password: 'Buyer1234!' });
    buyerToken = (buyerRes.body as { access_token: string }).access_token;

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
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /vendors/:slug', () => {
    it('should retrieve a vendor by slug', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/vendors/demo-store')
        .expect(200);

      const body = res.body as { slug: string; id: string };
      expect(body.slug).toBe('demo-store');
      expect(body.id).toBe(vendorId);
    });
  });

  describe('POST /vendors/apply', () => {
    it('should allow user to apply for a vendor account', async () => {
      const newVendorSlug = `new-store-${Date.now()}`;
      const res = await request(app.getHttpServer())
        .post('/v1/vendors/apply')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          name: 'New Store',
          slug: newVendorSlug,
          description: 'A brand new store',
        })
        .expect(201);

      const body = res.body as { slug: string; status: string };
      expect(body.slug).toBe(newVendorSlug);
      expect(body.status).toBe('pending');

      // Cleanup
      await prisma.vendor.delete({ where: { slug: newVendorSlug } });
    });
  });

  describe('PATCH /v1/vendors/:vendorId/theme', () => {
    it('should allow vendor owner to update theme', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/theme`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          themeName: 'clean-slate',
          mode: 'light',
        })
        .expect(200);

      expect((res.body as { success: boolean }).success).toBe(true);
      const updated = await prisma.vendor.findUnique({
        where: { id: vendorId },
      });
      const theme = updated?.theme as { themeName?: string } | null;
      expect(theme?.themeName).toBe('clean-slate');
    });

    it('should prevent non-owner from updating theme', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/theme`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          themeName: 'clean-slate',
          mode: 'light',
        })
        .expect(403);
    });
  });

  describe('Vendor Members', () => {
    it('should allow vendor owner to retrieve members', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/members`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(200);

      const body = res.body as { data: Array<{ role: { slug: string } }> };
      expect(Array.isArray(body.data)).toBeTruthy();
      expect(body.data.some((m) => m.role.slug === 'owner')).toBeTruthy();
    });

    it('should prevent non-owner from retrieving members', async () => {
      await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/members`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(403);
    });
  });
});
