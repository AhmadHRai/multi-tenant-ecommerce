import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

describe('Categories Flow (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let buyerToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    // Login as admin
    const adminRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'admin@platform.local', password: 'Admin1234!' });
    adminToken = (adminRes.body as { access_token: string }).access_token;

    // Login as buyer
    const buyerRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'buyer@example.local', password: 'Buyer1234!' });
    buyerToken = (buyerRes.body as { access_token: string }).access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /categories', () => {
    it('should return categories tree hierarchy', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/categories')
        .expect(200);

      const body = res.body as Array<{
        slug: string;
        children?: Array<{ slug: string }>;
      }>;
      expect(Array.isArray(body)).toBeTruthy();

      const clothing = body.find((c) => c.slug === 'clothing');
      expect(clothing).toBeDefined();
      expect(clothing?.children).toBeDefined();
      expect(
        clothing?.children?.some((child) => child.slug === 'clothing-tops'),
      ).toBeTruthy();
    });
  });

  describe('POST /categories', () => {
    const newCategorySlug = `test-cat-${Date.now()}`;

    it('should prevent buyer from creating a category', async () => {
      await request(app.getHttpServer())
        .post('/v1/categories')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          name: 'Test Category',
          slug: newCategorySlug,
        })
        .expect(403);
    });

    it('should prevent unauthenticated user from creating a category', async () => {
      await request(app.getHttpServer())
        .post('/v1/categories')
        .send({
          name: 'Test Category',
          slug: newCategorySlug,
        })
        .expect(401);
    });

    it('should allow admin to create a category', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test Category',
          slug: newCategorySlug,
        })
        .expect(201);

      const body = res.body as { id: string; slug: string };
      expect(body.slug).toBe(newCategorySlug);

      // Clean up the created category
      await request(app.getHttpServer())
        .delete(`/v1/categories/${body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });
  });
});
