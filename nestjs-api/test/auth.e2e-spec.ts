import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

interface AuthResponse {
  access_token: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

describe('Auth & Users Flow (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let buyerToken: string;
  const newEmail = `newbuyer${Date.now()}@example.local`;
  const password = 'Password123!';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    // Cleanup the new user created in test
    await prisma.user.deleteMany({
      where: { email: newEmail },
    });
    await app.close();
  });

  describe('Registration', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          email: newEmail,
          password: password,
          name: 'New Buyer',
        })
        .expect(201);

      const body = res.body as AuthResponse;
      expect(body).toHaveProperty('access_token');
      expect(body.user).toHaveProperty('id');
      expect(body.user.email).toBe(newEmail);
      expect(body.user.name).toBe('New Buyer');
      expect(body.user).not.toHaveProperty('passwordHash');
    });

    it('should fail registration if email already exists', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          email: newEmail,
          password: password,
          name: 'Another Buyer',
        })
        .expect(400);
    });
  });

  describe('Login', () => {
    it('should fail login with wrong password', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({
          email: newEmail,
          password: 'WrongPassword123!',
        })
        .expect(401);
    });

    it('should login successfully with correct password', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({
          email: newEmail,
          password: password,
        })
        .expect(200);

      const body = res.body as AuthResponse;
      expect(body).toHaveProperty('access_token');
      buyerToken = body.access_token;
    });
  });

  describe('Verify Token & Guards', () => {
    it('should verify a valid token', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({
          token: buyerToken,
        })
        .expect(200);

      const body = res.body as { email: string };
      expect(body.email).toBe(newEmail);
    });

    it('should fail to verify an invalid token', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({
          token: 'invalid-token-string',
        })
        .expect(401);
    });

    it('should block unauthenticated access to wishlist', async () => {
      await request(app.getHttpServer()).get('/v1/wishlist').expect(401);
    });

    it('should allow authenticated access to wishlist', async () => {
      await request(app.getHttpServer())
        .get('/v1/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);
    });
  });
});
