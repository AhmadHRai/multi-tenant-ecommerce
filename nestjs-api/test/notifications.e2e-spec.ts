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
interface NotificationResponse {
  id: string;
  type: string;
  message: string;
}

describe('NotificationsModule (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let vendorToken: string;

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
      .send({ email: 'vendor@example.local', password: 'Vendor1234!' });
    const vendorBody = vendorRes.body as LoginResponse;
    vendorToken = vendorBody.access_token;

    const vendorOwner = await prisma.user.findFirst({
      where: { email: 'vendor@example.local' },
    });

    await prisma.notification.deleteMany();
    await prisma.notification.create({
      data: {
        userId: vendorOwner?.id || '',
        type: 'general',
        message: 'Test notification',
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('should have created a notification for vendor', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/notifications')
      .set('Authorization', `Bearer ${vendorToken}`)
      .expect(200);

    const body = res.body as { data: NotificationResponse[] };
    expect(body.data.length).toBeGreaterThan(0);
    const notif = body.data.find((n) => n.type === 'general');
    expect(notif).toBeDefined();
  });

  it('should get unread count and mark all as read', async () => {
    const countRes = await request(app.getHttpServer())
      .get('/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${vendorToken}`)
      .expect(200);

    expect(Number(countRes.text)).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .patch('/v1/notifications/all/read')
      .set('Authorization', `Bearer ${vendorToken}`)
      .expect(200);

    const countRes2 = await request(app.getHttpServer())
      .get('/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${vendorToken}`)
      .expect(200);

    expect(countRes2.text).toBe('0');
  });
});
