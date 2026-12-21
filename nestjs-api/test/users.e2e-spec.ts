import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRole } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Admin Users Management (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let buyerToken: string;
  let createdUserId: string;
  const testEmail = `testuser_${Date.now()}@example.local`;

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
      .send({ email: 'admin@platform.local', password: 'Admin1234!' })
      .expect(200);
    adminToken = (adminRes.body as { access_token: string }).access_token;

    // Login as buyer (non-admin)
    const buyerRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'buyer@example.local', password: 'Buyer1234!' })
      .expect(200);
    buyerToken = (buyerRes.body as { access_token: string }).access_token;
  });

  afterAll(async () => {
    if (createdUserId) {
      await prisma.user.deleteMany({ where: { id: createdUserId } });
    }
    await app.close();
  });

  describe('Authorization', () => {
    it('should reject non-admin from accessing /v1/admin/users', async () => {
      await request(app.getHttpServer())
        .get('/v1/admin/users')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(403);
    });
  });

  describe('CRUD Operations (Admin)', () => {
    it('should create a new user', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: testEmail,
          name: 'Test User',
          password: 'TestPassword123!',
          platformRole: PlatformRole.buyer,
        })
        .expect(201);

      const body = res.body as { id: string; email: string; name: string };
      expect(body).toHaveProperty('id');
      expect(body.email).toBe(testEmail);
      expect(body.name).toBe('Test User');

      createdUserId = body.id;
    });

    it('should fetch list of users including the new one', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const body = res.body as { data: { id: string }[] };
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data.find((u) => u.id === createdUserId)).toBeDefined();
    });

    it('should fetch the single user by ID', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/admin/users/${createdUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const body = res.body as { id: string; email: string };
      expect(body.id).toBe(createdUserId);
      expect(body.email).toBe(testEmail);
    });

    it('should update the user details', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/v1/admin/users/${createdUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Test User' })
        .expect(200);

      const body = res.body as { name: string };
      expect(body.name).toBe('Updated Test User');
    });

    it('should change the user password', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/admin/users/${createdUserId}/password`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ password: 'NewPassword321!' })
        .expect(200);

      // Verify new password works by logging in
      await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: testEmail, password: 'NewPassword321!' })
        .expect(200);
    });

    it('should delete the user', async () => {
      await request(app.getHttpServer())
        .delete(`/v1/admin/users/${createdUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // Verify soft-deletion & anonymization
      const afterRes = await request(app.getHttpServer())
        .get(`/v1/admin/users/${createdUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      const afterBody = afterRes.body as { status: string; email: string };
      expect(afterBody.status).toBe('deleted');
      expect(afterBody.email).not.toBe(testEmail);

      createdUserId = '';
    });
  });
});
