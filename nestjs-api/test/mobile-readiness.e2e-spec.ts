import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DevicePlatform, OrderStatus, UserStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { hashOpaqueToken } from '../src/common/utils/token-crypto';
import { OutboxService } from '../src/modules/outbox/outbox.service';

describe('Mobile & Flutter Readiness Integration (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let outboxService: OutboxService;

  const createdUserIds: string[] = [];
  const createdVendorIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdSessionIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    outboxService = app.get(OutboxService);
  });

  afterAll(async () => {
    for (const orderId of createdOrderIds) {
      await prisma.shipmentEvent.deleteMany({
        where: { shipment: { orderId } },
      });
      await prisma.shipment.deleteMany({ where: { orderId } });
      await prisma.orderStatusHistory.deleteMany({ where: { orderId } });
      await prisma.orderItem.deleteMany({ where: { orderId } });
      await prisma.order.deleteMany({ where: { id: orderId } });
    }
    if (createdSessionIds.length > 0) {
      await prisma.checkoutSession.deleteMany({
        where: { id: { in: createdSessionIds } },
      });
    }
    if (createdVendorIds.length > 0) {
      await prisma.vendorMember.deleteMany({
        where: { vendorId: { in: createdVendorIds } },
      });
      await prisma.vendor.deleteMany({
        where: { id: { in: createdVendorIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { actorId: { in: createdUserIds } },
      });
      await prisma.notification.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  describe('Health & Mobile App Config', () => {
    it('serves neutral health probes and /v1/app/config', async () => {
      await request(app.getHttpServer()).get('/health/live').expect(200);
      await request(app.getHttpServer()).get('/health/ready').expect(200);

      const res = await request(app.getHttpServer())
        .get('/v1/app/config')
        .query({ platform: 'ios', currentVersion: '0.5.0' })
        .expect(200);

      const body = res.body as {
        platform: string;
        forceUpdate: boolean;
        minSupportedVersion: string;
        featureFlags: { orderCancellation: boolean };
      };
      expect(body.platform).toBe('ios');
      expect(body.forceUpdate).toBe(true);
      expect(body.featureFlags.orderCancellation).toBe(true);
    });
  });

  describe('Refresh Rotation, Sessions, Password Reset & Self-Deletion', () => {
    const userEmail = `mobile_${Date.now()}@example.local`;
    const initialPass = 'MobilePass123!';
    let userId: string;
    let accessToken: string;
    let refreshToken: string;

    it('registers user with refresh_token and lists active sessions', async () => {
      const regRes = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          email: userEmail,
          name: 'Mobile User',
          password: initialPass,
          deviceName: 'Pixel 9 Pro',
          platform: DevicePlatform.android,
          appVersion: '1.2.0',
        })
        .expect(201);

      const body = regRes.body as {
        access_token: string;
        refresh_token: string;
        expires_in: number;
        user: { id: string };
      };
      expect(body.access_token).toBeDefined();
      expect(body.refresh_token).toBeDefined();
      expect(body.expires_in).toBe(900);
      userId = body.user.id;
      createdUserIds.push(userId);
      accessToken = body.access_token;
      refreshToken = body.refresh_token;

      const sessionsRes = await request(app.getHttpServer())
        .get('/v1/auth/sessions')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const sessionsBody = sessionsRes.body as {
        data: Array<{ id: string; deviceName: string }>;
        meta: { total: number };
      };
      expect(sessionsBody.meta.total).toBe(1);
      expect(sessionsBody.data[0]?.deviceName).toBe('Pixel 9 Pro');
    });

    it('rotates refresh token, returns 409 inside grace window, and revokes family on stale reuse', async () => {
      const oldToken = refreshToken;
      const rotateRes = await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: oldToken })
        .expect(200);

      const rotated = rotateRes.body as {
        access_token: string;
        refresh_token: string;
      };
      expect(rotated.refresh_token).toBeDefined();
      expect(rotated.refresh_token).not.toBe(oldToken);
      accessToken = rotated.access_token;
      refreshToken = rotated.refresh_token;

      // Inside 10s grace window -> 409 Conflict without revoking family
      await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: oldToken })
        .expect(409);

      // Newest token still works because family was NOT revoked
      const rotate2Res = await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: refreshToken })
        .expect(200);
      refreshToken = (rotate2Res.body as { refresh_token: string })
        .refresh_token;

      // Parallel race on the same refresh token -> 1 succeeds (200), 1 gets 409 Conflict, family NOT revoked
      const raceToken = refreshToken;
      const [raceA, raceB] = await Promise.all([
        request(app.getHttpServer())
          .post('/v1/auth/refresh')
          .send({ refresh_token: raceToken }),
        request(app.getHttpServer())
          .post('/v1/auth/refresh')
          .send({ refresh_token: raceToken }),
      ]);
      const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const winnerRes = raceA.status === 200 ? raceA : raceB;
      const newlyMintedToken = (winnerRes.body as { refresh_token: string })
        .refresh_token;
      expect(newlyMintedToken).toBeDefined();
      expect(newlyMintedToken).not.toBe(raceToken);

      // Newly minted token still works (family was NOT revoked by concurrent 409)
      const followUpRes = await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: newlyMintedToken })
        .expect(200);
      refreshToken = (followUpRes.body as { refresh_token: string })
        .refresh_token;

      // Force oldToken's revokedAt outside the 10s grace window -> 401 & revokes entire family
      await prisma.refreshToken.update({
        where: { tokenHash: hashOpaqueToken(oldToken) },
        data: { revokedAt: new Date(Date.now() - 30_000) },
      });

      await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: oldToken })
        .expect(401);

      // Latest token in the compromised family is now revoked as well
      await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: refreshToken })
        .expect(401);
    });

    it('handles forgot-password outbox and atomic single-use reset-password', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/forgot-password')
        .send({ email: userEmail })
        .expect(200);

      const processed = await outboxService.processBatch(10);
      expect(processed).toBeGreaterThanOrEqual(1);

      // Insert a known token hash to verify atomic single-use consumption
      const knownRawToken = `e2e-reset-${randomUUID()}`;
      await prisma.passwordResetToken.create({
        data: {
          userId,
          tokenHash: hashOpaqueToken(knownRawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      await request(app.getHttpServer())
        .post('/v1/auth/reset-password')
        .send({ token: knownRawToken, newPassword: 'ResetPass456!' })
        .expect(200);

      // Second use of same token fails
      await request(app.getHttpServer())
        .post('/v1/auth/reset-password')
        .send({ token: knownRawToken, newPassword: 'AnotherPass789!' })
        .expect(400);

      // Login with new password succeeds
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: userEmail, password: 'ResetPass456!' })
        .expect(200);

      accessToken = (loginRes.body as { access_token: string }).access_token;
      refreshToken = (loginRes.body as { refresh_token: string }).refresh_token;
    });

    it('supports /v1/users/me GET/PATCH, change-password, device registration, and account deletion', async () => {
      const meRes = await request(app.getHttpServer())
        .get('/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect((meRes.body as { email: string }).email).toBe(userEmail);

      const patchRes = await request(app.getHttpServer())
        .patch('/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Mobile User Updated', phone: '+15550199' })
        .expect(200);
      expect((patchRes.body as { phone: string }).phone).toBe('+15550199');

      // Device token registration & unregister (URL-encoded + body)
      const pushToken = 'fcm:token/with+special=chars';
      await request(app.getHttpServer())
        .post('/v1/notifications/devices')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          token: pushToken,
          platform: DevicePlatform.ios,
          deviceName: 'iPhone 16',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/v1/notifications/devices/unregister')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ token: pushToken })
        .expect(200);

      const deactivated = await prisma.deviceToken.findUnique({
        where: { token: pushToken },
      });
      expect(deactivated?.isActive).toBe(false);

      // Change password
      await request(app.getHttpServer())
        .post('/v1/users/me/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'ResetPass456!',
          newPassword: 'FinalPass789!',
        })
        .expect(200);

      // Old refresh token was revoked by change-password
      await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refresh_token: refreshToken })
        .expect(401);

      // Re-login with FinalPass789!
      const reloginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: userEmail, password: 'FinalPass789!' })
        .expect(200);
      accessToken = (reloginRes.body as { access_token: string }).access_token;

      // Wrong password rejected on DELETE /v1/users/me
      await request(app.getHttpServer())
        .delete('/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ password: 'WrongPassword!' })
        .expect(401);

      // Delete & anonymize account
      await request(app.getHttpServer())
        .delete('/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ password: 'FinalPass789!' })
        .expect(200);

      const deletedUser = await prisma.user.findUnique({
        where: { id: userId },
      });
      expect(deletedUser?.status).toBe(UserStatus.deleted);
      expect(deletedUser?.passwordHash).toBeNull();
      expect(deletedUser?.email).toBe(`deleted_${userId}@anonymized.local`);

      // Existing JWT is now rejected with 403
      await request(app.getHttpServer())
        .get('/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(403);
    });
  });

  describe('Buyer Order Cancel, Stock Release & Shipment Tracking', () => {
    it('allows buyer to cancel confirmed order and inspect shipment tracking events', async () => {
      const buyerLogin = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'buyer@example.local', password: 'Buyer1234!' })
        .expect(200);
      const buyerToken = (buyerLogin.body as { access_token: string })
        .access_token;

      const vendorLogin = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'vendor@example.local', password: 'Vendor1234!' })
        .expect(200);
      const vendorToken = (vendorLogin.body as { access_token: string })
        .access_token;

      const buyer = await prisma.user.findUniqueOrThrow({
        where: { email: 'buyer@example.local' },
      });
      const variant = await prisma.productVariant.findFirstOrThrow({
        where: { sku: 'TSHIRT-S-WHITE' },
        include: { product: true },
      });
      const vendorId = variant.product.vendorId;

      const address = await prisma.address.create({
        data: {
          userId: buyer.id,
          label: 'Mobile Test',
          fullName: 'Buyer Test',
          phone: '555-0100',
          line1: '100 App Way',
          city: 'Austin',
          state: 'TX',
          postalCode: '78701',
          country: 'US',
        },
      });

      // 1. Place order to cancel
      await request(app.getHttpServer())
        .post('/v1/cart/items')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ productVariantId: variant.id, quantity: 1 })
        .expect(201);

      const stockBeforeOrder = (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: variant.id },
        })
      ).stock;

      const checkout1 = await request(app.getHttpServer())
        .post('/v1/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('Idempotency-Key', `cancel-order-${Date.now()}`)
        .send({ addressId: address.id })
        .expect(201);
      const c1 = checkout1.body as {
        checkoutSessionId: string;
        orders: Array<{ id: string }>;
      };
      createdSessionIds.push(c1.checkoutSessionId);
      const cancelOrderId = c1.orders[0]!.id;
      createdOrderIds.push(cancelOrderId);

      // Cancel order as buyer
      const cancelRes = await request(app.getHttpServer())
        .post(`/v1/orders/${cancelOrderId}/cancel`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('Idempotency-Key', `buyer-cancel-${Date.now()}`)
        .send({ reason: 'Ordered wrong size' })
        .expect(200);
      expect((cancelRes.body as { status: string }).status).toBe(
        OrderStatus.cancelled,
      );

      // Stock is restored
      const stockAfterCancel = (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: variant.id },
        })
      ).stock;
      expect(stockAfterCancel).toBe(stockBeforeOrder);

      // 2. Place second order, create shipment, add tracking event, verify GET /v1/orders/:id/tracking
      await request(app.getHttpServer())
        .post('/v1/cart/items')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ productVariantId: variant.id, quantity: 1 })
        .expect(201);

      const checkout2 = await request(app.getHttpServer())
        .post('/v1/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('Idempotency-Key', `track-order-${Date.now()}`)
        .send({ addressId: address.id })
        .expect(201);
      const c2 = checkout2.body as {
        checkoutSessionId: string;
        orders: Array<{ id: string }>;
      };
      createdSessionIds.push(c2.checkoutSessionId);
      const trackOrderId = c2.orders[0]!.id;
      createdOrderIds.push(trackOrderId);

      const shipRes = await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/orders/${trackOrderId}/shipments`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .set('Idempotency-Key', `ship-${Date.now()}`)
        .send({
          carrier: 'UPS',
          trackingNumber: '1Z999AA10123456784',
        })
        .expect(201);
      const shipmentId = (shipRes.body as { shipment: { id: string } }).shipment
        .id;

      await request(app.getHttpServer())
        .post(
          `/v1/vendors/${vendorId}/orders/${trackOrderId}/shipments/${shipmentId}/events`,
        )
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({
          status: 'in_transit',
          title: 'Arrived at Dallas hub',
          location: 'Dallas, TX',
        })
        .expect(201);

      const trackingRes = await request(app.getHttpServer())
        .get(`/v1/orders/${trackOrderId}/tracking`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .expect(200);

      const trackingBody = trackingRes.body as {
        orderId: string;
        shipments: Array<{
          events: Array<{ status: string; title: string }>;
        }>;
      };
      expect(trackingBody.orderId).toBe(trackOrderId);
      expect(trackingBody.shipments[0]?.events.length).toBe(2);
      expect(trackingBody.shipments[0]?.events[0]?.title).toBe(
        'Shipment created',
      );
      expect(trackingBody.shipments[0]?.events[1]?.title).toBe(
        'Arrived at Dallas hub',
      );

      await prisma.address.delete({ where: { id: address.id } });
    });
  });
});
