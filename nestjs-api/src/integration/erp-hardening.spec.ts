import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { randomUUID } from 'crypto';
import type { Server } from 'http';
import {
  IdempotencyStatus,
  PlatformRole,
  Prisma,
  ProductStatus,
  PurchaseOrderStatus,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import { AppModule } from '../app.module';
import { PrismaService } from '../common/prisma/prisma.service';
import { IdempotencyService } from '../common/idempotency/idempotency.service';
import { PrismaExceptionFilter } from '../common/filters/prisma-exception.filter';

interface AdjustResponseBody {
  success: boolean;
  movementId: string;
  onHand: number;
  reserved: number;
  available: number;
  delta: number;
}

interface MergeCartResponseBody {
  cart: {
    items: { productVariantId: string; quantity: number }[];
  };
  warnings: string[];
}

interface PurchaseOrderResponseBody {
  id: string;
  status: PurchaseOrderStatus;
  receivedAt: string | null;
  items: {
    id: string;
    variantId: string;
    quantityOrdered: number;
    quantityReceived: number;
    variant?: { id: string; costPrice: string | number };
  }[];
}

describe('Phase 0B ERP Hardening, Concurrency, Idempotency & RBAC (Integration)', () => {
  jest.setTimeout(30000);

  let app: INestApplication;
  let httpServer: Server;
  let prisma: PrismaService;
  let jwtService: JwtService;

  const runId = randomUUID().slice(0, 8);

  // Fixture IDs for cleanup
  let categoryId: string;
  let vendorAId: string;
  let vendorBId: string;
  let suspendedVendorId: string;
  let whA1Id: string;
  let whA2Id: string;
  let whB1Id: string;
  let ownerAId: string;
  let ownerBId: string;
  let clerkAId: string;
  let clerkAMemberId: string;
  let suspendedOwnerId: string;
  let buyer1Id: string;
  let buyer2Id: string;
  let buyer1AddressId: string;
  let buyer2AddressId: string;
  let variantLastUnitId: string;
  let variantDeadlockXId: string;
  let variantDeadlockYId: string;
  let variantMergeId: string;
  let variantPoId: string;
  let supplierAId: string;

  let ownerAToken: string;
  let clerkAToken: string;
  let suspendedOwnerToken: string;
  let buyer1Token: string;
  let buyer2Token: string;

  function signToken(user: {
    id: string;
    email: string;
    name: string;
    platformRole: PlatformRole;
  }): string {
    return jwtService.sign({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.platformRole,
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new PrismaExceptionFilter());
    await app.init();

    httpServer = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);

    // Fetch system roles seeded in DB
    const [ownerRole, clerkRole] = await Promise.all([
      prisma.vendorRole.findFirstOrThrow({
        where: { isSystem: true, vendorId: null, slug: 'owner' },
      }),
      prisma.vendorRole.findFirstOrThrow({
        where: { isSystem: true, vendorId: null, slug: 'inventory_clerk' },
      }),
    ]);

    // Create isolated category
    const category = await prisma.category.create({
      data: {
        slug: `test-cat-${runId}`,
        name: `Test Category ${runId}`,
      },
    });
    categoryId = category.id;

    // Create users
    const [ownerA, ownerB, clerkA, suspendedOwner, buyer1, buyer2] =
      await Promise.all([
        prisma.user.create({
          data: {
            email: `owner-a-${runId}@test.local`,
            passwordHash: 'not-used-jwt-signed',
            name: 'Owner A',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        }),
        prisma.user.create({
          data: {
            email: `owner-b-${runId}@test.local`,
            passwordHash: 'not-used-jwt-signed',
            name: 'Owner B',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        }),
        prisma.user.create({
          data: {
            email: `clerk-a-${runId}@test.local`,
            passwordHash: 'not-used-jwt-signed',
            name: 'Clerk A',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        }),
        prisma.user.create({
          data: {
            email: `susp-owner-${runId}@test.local`,
            passwordHash: 'not-used-jwt-signed',
            name: 'Suspended Vendor Owner',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        }),
        prisma.user.create({
          data: {
            email: `buyer1-${runId}@test.local`,
            passwordHash: 'not-used-jwt-signed',
            name: 'Buyer One',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        }),
        prisma.user.create({
          data: {
            email: `buyer2-${runId}@test.local`,
            passwordHash: 'not-used-jwt-signed',
            name: 'Buyer Two',
            platformRole: PlatformRole.buyer,
            status: UserStatus.active,
          },
        }),
      ]);

    ownerAId = ownerA.id;
    ownerBId = ownerB.id;
    clerkAId = clerkA.id;
    suspendedOwnerId = suspendedOwner.id;
    buyer1Id = buyer1.id;
    buyer2Id = buyer2.id;

    ownerAToken = signToken(ownerA);
    clerkAToken = signToken(clerkA);
    suspendedOwnerToken = signToken(suspendedOwner);
    buyer1Token = signToken(buyer1);
    buyer2Token = signToken(buyer2);

    // Create vendors
    const [vendorA, vendorB, suspendedVendor] = await Promise.all([
      prisma.vendor.create({
        data: {
          slug: `vendor-a-${runId}`,
          name: `Vendor A ${runId}`,
          status: VendorStatus.active,
          flatShippingFee: new Prisma.Decimal(5),
        },
      }),
      prisma.vendor.create({
        data: {
          slug: `vendor-b-${runId}`,
          name: `Vendor B ${runId}`,
          status: VendorStatus.active,
          flatShippingFee: new Prisma.Decimal(5),
        },
      }),
      prisma.vendor.create({
        data: {
          slug: `vendor-susp-${runId}`,
          name: `Vendor Suspended ${runId}`,
          status: VendorStatus.suspended,
          flatShippingFee: new Prisma.Decimal(5),
        },
      }),
    ]);

    vendorAId = vendorA.id;
    vendorBId = vendorB.id;
    suspendedVendorId = suspendedVendor.id;

    // Create memberships
    const [, clerkMember] = await Promise.all([
      prisma.vendorMember.create({
        data: {
          userId: ownerAId,
          vendorId: vendorAId,
          roleId: ownerRole.id,
          status: VendorMemberStatus.active,
        },
      }),
      prisma.vendorMember.create({
        data: {
          userId: clerkAId,
          vendorId: vendorAId,
          roleId: clerkRole.id,
          status: VendorMemberStatus.active,
        },
      }),
      prisma.vendorMember.create({
        data: {
          userId: ownerBId,
          vendorId: vendorBId,
          roleId: ownerRole.id,
          status: VendorMemberStatus.active,
        },
      }),
      prisma.vendorMember.create({
        data: {
          userId: suspendedOwnerId,
          vendorId: suspendedVendorId,
          roleId: ownerRole.id,
          status: VendorMemberStatus.active,
        },
      }),
    ]);
    clerkAMemberId = clerkMember.id;

    // Create warehouses
    const [whA1, whA2, whB1] = await Promise.all([
      prisma.warehouse.create({
        data: {
          vendorId: vendorAId,
          name: 'Main A',
          code: 'MAIN',
          isDefault: true,
          isActive: true,
        },
      }),
      prisma.warehouse.create({
        data: {
          vendorId: vendorAId,
          name: 'Overflow A',
          code: 'OVER',
          isDefault: false,
          isActive: true,
        },
      }),
      prisma.warehouse.create({
        data: {
          vendorId: vendorBId,
          name: 'Main B',
          code: 'MAIN',
          isDefault: true,
          isActive: true,
        },
      }),
    ]);
    whA1Id = whA1.id;
    whA2Id = whA2.id;
    whB1Id = whB1.id;

    // Create products & variants for Vendor A
    const productA = await prisma.product.create({
      data: {
        vendorId: vendorAId,
        categoryId,
        title: `Test Product ${runId}`,
        description: 'Test product for ERP hardening tests',
        status: ProductStatus.published,
        basePrice: new Prisma.Decimal(50),
        variants: {
          create: [
            {
              sku: `SKU-LAST-${runId}`,
              price: new Prisma.Decimal(50),
              costPrice: new Prisma.Decimal(20),
              stock: 1,
              isDefault: true,
            },
            {
              sku: `SKU-DLX-${runId}`,
              price: new Prisma.Decimal(30),
              costPrice: new Prisma.Decimal(12),
              stock: 10,
            },
            {
              sku: `SKU-DLY-${runId}`,
              price: new Prisma.Decimal(40),
              costPrice: new Prisma.Decimal(15),
              stock: 10,
            },
            {
              sku: `SKU-MRG-${runId}`,
              price: new Prisma.Decimal(25),
              costPrice: new Prisma.Decimal(10),
              stock: 3,
            },
            {
              sku: `SKU-PO-${runId}`,
              price: new Prisma.Decimal(60),
              costPrice: new Prisma.Decimal(10),
              stock: 10,
            },
          ],
        },
      },
      include: { variants: true },
    });

    const findVar = (prefix: string) =>
      productA.variants.find((v) => v.sku.startsWith(prefix))!.id;

    variantLastUnitId = findVar('SKU-LAST-');
    variantDeadlockXId = findVar('SKU-DLX-');
    variantDeadlockYId = findVar('SKU-DLY-');
    variantMergeId = findVar('SKU-MRG-');
    variantPoId = findVar('SKU-PO-');

    // Create InventoryLevel rows in Vendor A MAIN warehouse
    await prisma.inventoryLevel.createMany({
      data: [
        {
          vendorId: vendorAId,
          variantId: variantLastUnitId,
          warehouseId: whA1Id,
          onHand: 1,
          reserved: 0,
          incoming: 0,
          reorderPoint: 2,
        },
        {
          vendorId: vendorAId,
          variantId: variantDeadlockXId,
          warehouseId: whA1Id,
          onHand: 10,
          reserved: 0,
          incoming: 0,
          reorderPoint: 2,
        },
        {
          vendorId: vendorAId,
          variantId: variantDeadlockYId,
          warehouseId: whA1Id,
          onHand: 10,
          reserved: 0,
          incoming: 0,
          reorderPoint: 2,
        },
        {
          vendorId: vendorAId,
          variantId: variantMergeId,
          warehouseId: whA1Id,
          onHand: 3,
          reserved: 0,
          incoming: 0,
          reorderPoint: 2,
        },
        {
          vendorId: vendorAId,
          variantId: variantPoId,
          warehouseId: whA1Id,
          onHand: 10,
          reserved: 0,
          incoming: 0,
          reorderPoint: 2,
        },
      ],
    });

    // Create Supplier for Vendor A
    const supplierA = await prisma.supplier.create({
      data: {
        vendorId: vendorAId,
        name: `Acme Supply ${runId}`,
        email: `supply-${runId}@test.local`,
      },
    });
    supplierAId = supplierA.id;

    // Create Addresses for Buyers 1 & 2
    const [addr1, addr2] = await Promise.all([
      prisma.address.create({
        data: {
          userId: buyer1Id,
          label: 'Home',
          fullName: 'Buyer One',
          phone: '555-0101',
          line1: '100 Main St',
          city: 'Metropolis',
          state: 'NY',
          postalCode: '10001',
          country: 'US',
          isDefault: true,
        },
      }),
      prisma.address.create({
        data: {
          userId: buyer2Id,
          label: 'Home',
          fullName: 'Buyer Two',
          phone: '555-0102',
          line1: '200 Oak Ave',
          city: 'Metropolis',
          state: 'NY',
          postalCode: '10002',
          country: 'US',
          isDefault: true,
        },
      }),
    ]);
    buyer1AddressId = addr1.id;
    buyer2AddressId = addr2.id;
  });

  afterAll(async () => {
    const testUserIds = [
      ownerAId,
      ownerBId,
      clerkAId,
      suspendedOwnerId,
      buyer1Id,
      buyer2Id,
    ].filter(Boolean);
    const testVendorIds = [vendorAId, vendorBId, suspendedVendorId].filter(
      Boolean,
    );

    if (prisma) {
      await prisma.idempotencyKey.deleteMany({
        where: { actorId: { in: testUserIds } },
      });
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { actorId: { in: testUserIds } },
            { vendorId: { in: testVendorIds } },
          ],
        },
      });
      await prisma.order.deleteMany({
        where: { vendorId: { in: testVendorIds } },
      });
      await prisma.checkoutSession.deleteMany({
        where: { userId: { in: testUserIds } },
      });
      await prisma.purchaseOrder.deleteMany({
        where: { vendorId: { in: testVendorIds } },
      });
      await prisma.stockTransfer.deleteMany({
        where: { vendorId: { in: testVendorIds } },
      });
      await prisma.supplier.deleteMany({
        where: { vendorId: { in: testVendorIds } },
      });
      await prisma.vendor.deleteMany({
        where: { id: { in: testVendorIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: testUserIds } },
      });
      if (categoryId) {
        await prisma.category.deleteMany({ where: { id: categoryId } });
      }
    }

    if (app) {
      await app.close();
    }
  });

  // =========================================================================
  // 1. LIVE RBAC & CROSS-TENANT ISOLATION
  // =========================================================================

  describe('1. Live RBAC & Cross-Tenant Isolation', () => {
    it('blocks Vendor A owner from accessing Vendor B resources (403)', async () => {
      await request(httpServer)
        .get(`/vendors/${vendorBId}/inventory/levels`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(403);

      await request(httpServer)
        .get(`/vendors/${vendorBId}/warehouses`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(403);

      await request(httpServer)
        .get(`/vendors/${vendorBId}/customers`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(403);

      await request(httpServer)
        .delete(`/vendors/${vendorBId}/warehouses/${whB1Id}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(403);
    });

    it('rejects requests for a suspended vendor (403)', async () => {
      await request(httpServer)
        .get(`/vendors/${suspendedVendorId}/warehouses`)
        .set('Authorization', `Bearer ${suspendedOwnerToken}`)
        .expect(403);
    });

    it('enforces granular permissions (inventory_clerk allowed inventory:read, denied customers:read & analytics:read)', async () => {
      await request(httpServer)
        .get(`/vendors/${vendorAId}/inventory/levels`)
        .set('Authorization', `Bearer ${clerkAToken}`)
        .expect(200);

      await request(httpServer)
        .get(`/vendors/${vendorAId}/customers`)
        .set('Authorization', `Bearer ${clerkAToken}`)
        .expect(403);

      await request(httpServer)
        .get(`/vendors/${vendorAId}/analytics/overview`)
        .set('Authorization', `Bearer ${clerkAToken}`)
        .expect(403);
    });

    it('immediately rejects a revoked/suspended vendor staff member even with a valid JWT (403)', async () => {
      await prisma.vendorMember.update({
        where: { id: clerkAMemberId },
        data: { status: VendorMemberStatus.suspended },
      });

      await request(httpServer)
        .get(`/vendors/${vendorAId}/inventory/levels`)
        .set('Authorization', `Bearer ${clerkAToken}`)
        .expect(403);

      // Restore active status
      await prisma.vendorMember.update({
        where: { id: clerkAMemberId },
        data: { status: VendorMemberStatus.active },
      });
    });
  });

  // =========================================================================
  // 2. IDEMPOTENCY (REPLAY, 409 PROCESSING, 422 PAYLOAD MISMATCH)
  // =========================================================================

  describe('2. Idempotency (@Idempotent)', () => {
    it('replays cached response on retry without repeating mutation, and returns 422 on payload mismatch', async () => {
      const idemKey = `idem-adjust-${runId}`;
      const payload = {
        variantId: variantDeadlockXId,
        warehouseId: whA2Id,
        delta: 5,
        note: 'Initial idempotent adjustment',
      };

      const firstRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/inventory/adjust`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', idemKey)
        .send(payload)
        .expect(201);

      const firstBody = firstRes.body as AdjustResponseBody;
      expect(firstBody.success).toBe(true);
      expect(firstBody.onHand).toBe(5);

      // Retry with identical key & payload → replays exact response without adding another +5
      const replayRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/inventory/adjust`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', idemKey)
        .send(payload)
        .expect(201);

      const replayBody = replayRes.body as AdjustResponseBody;
      expect(replayBody.movementId).toBe(firstBody.movementId);
      expect(replayBody.onHand).toBe(5);

      const dbLevel = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantDeadlockXId,
            warehouseId: whA2Id,
          },
        },
      });
      expect(dbLevel.onHand).toBe(5);

      // Reuse same key with DIFFERENT payload → 422 Unprocessable Entity
      await request(httpServer)
        .post(`/vendors/${vendorAId}/inventory/adjust`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', idemKey)
        .send({ ...payload, delta: 9 })
        .expect(422);
    });

    it('returns 409 Conflict when an identical Idempotency-Key is currently processing', async () => {
      const processingKey = `idem-proc-${runId}`;
      const route = `POST /vendors/${vendorAId}/inventory/adjust`;
      const payload = {
        variantId: variantDeadlockXId,
        warehouseId: whA2Id,
        delta: 1,
      };
      const idempotencyService = app.get(IdempotencyService);
      const requestHash = idempotencyService.computeRequestHash(payload);

      await prisma.idempotencyKey.create({
        data: {
          key: processingKey,
          actorId: ownerAId,
          route,
          requestHash,
          status: IdempotencyStatus.processing,
          expiresAt: new Date(Date.now() + 60_000),
        },
      });

      await request(httpServer)
        .post(`/vendors/${vendorAId}/inventory/adjust`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', processingKey)
        .send(payload)
        .expect(409);
    });
  });

  // =========================================================================
  // 3. CHECKOUT CONCURRENCY & DEADLOCK SAFETY
  // =========================================================================

  describe('3. Checkout Concurrency & Deadlock Safety', () => {
    it('prevents overselling when 2 buyers race for the last 1 unit (1 succeeds, 1 fails with 400)', async () => {
      // Both buyers add the last 1 unit to their respective carts
      await Promise.all([
        request(httpServer)
          .post('/cart/items')
          .set('Authorization', `Bearer ${buyer1Token}`)
          .send({ productVariantId: variantLastUnitId, quantity: 1 })
          .expect(201),
        request(httpServer)
          .post('/cart/items')
          .set('Authorization', `Bearer ${buyer2Token}`)
          .send({ productVariantId: variantLastUnitId, quantity: 1 })
          .expect(201),
      ]);

      // Race both checkouts in parallel
      const [res1, res2] = await Promise.all([
        request(httpServer)
          .post('/checkout')
          .set('Authorization', `Bearer ${buyer1Token}`)
          .set('Idempotency-Key', `race-b1-${runId}`)
          .send({ addressId: buyer1AddressId }),
        request(httpServer)
          .post('/checkout')
          .set('Authorization', `Bearer ${buyer2Token}`)
          .set('Idempotency-Key', `race-b2-${runId}`)
          .send({ addressId: buyer2AddressId }),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 400]);

      const level = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantLastUnitId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(level.onHand).toBe(1);
      expect(level.reserved).toBe(1);
      expect(level.onHand - level.reserved).toBe(0);
    });

    it('completes opposite-order multi-item parallel checkouts without deadlocks', async () => {
      // Clear any leftover cart items first
      await prisma.cartItem.deleteMany({
        where: { cart: { userId: { in: [buyer1Id, buyer2Id] } } },
      });

      // Buyer 1 adds [X, Y]; Buyer 2 adds [Y, X]
      await request(httpServer)
        .post('/cart/items')
        .set('Authorization', `Bearer ${buyer1Token}`)
        .send({ productVariantId: variantDeadlockXId, quantity: 2 })
        .expect(201);
      await request(httpServer)
        .post('/cart/items')
        .set('Authorization', `Bearer ${buyer1Token}`)
        .send({ productVariantId: variantDeadlockYId, quantity: 2 })
        .expect(201);

      await request(httpServer)
        .post('/cart/items')
        .set('Authorization', `Bearer ${buyer2Token}`)
        .send({ productVariantId: variantDeadlockYId, quantity: 3 })
        .expect(201);
      await request(httpServer)
        .post('/cart/items')
        .set('Authorization', `Bearer ${buyer2Token}`)
        .send({ productVariantId: variantDeadlockXId, quantity: 3 })
        .expect(201);

      const [res1, res2] = await Promise.all([
        request(httpServer)
          .post('/checkout')
          .set('Authorization', `Bearer ${buyer1Token}`)
          .set('Idempotency-Key', `deadlock-b1-${runId}`)
          .send({ addressId: buyer1AddressId }),
        request(httpServer)
          .post('/checkout')
          .set('Authorization', `Bearer ${buyer2Token}`)
          .set('Idempotency-Key', `deadlock-b2-${runId}`)
          .send({ addressId: buyer2AddressId }),
      ]);

      expect(res1.status).toBe(201);
      expect(res2.status).toBe(201);

      const [lvlX, lvlY] = await Promise.all([
        prisma.inventoryLevel.findUniqueOrThrow({
          where: {
            variantId_warehouseId: {
              variantId: variantDeadlockXId,
              warehouseId: whA1Id,
            },
          },
        }),
        prisma.inventoryLevel.findUniqueOrThrow({
          where: {
            variantId_warehouseId: {
              variantId: variantDeadlockYId,
              warehouseId: whA1Id,
            },
          },
        }),
      ]);

      // Total reserved for X and Y should be 2 + 3 = 5 each (across MAIN warehouse)
      expect(lvlX.reserved).toBe(5);
      expect(lvlY.reserved).toBe(5);
    });
  });

  // =========================================================================
  // 4. GUEST → USER CART MERGE CLAMPING
  // =========================================================================

  describe('4. Guest → User Cart Merge Clamping', () => {
    it('clamps merged quantity to live available stock and returns warnings', async () => {
      const guestId = `guest-${runId}`;

      await prisma.cartItem.deleteMany({
        where: { cart: { userId: buyer1Id } },
      });

      // Variant has 3 available: user has 2, guest has 3 → merged 5 clamped to 3
      await request(httpServer)
        .post('/cart/items')
        .set('Authorization', `Bearer ${buyer1Token}`)
        .send({ productVariantId: variantMergeId, quantity: 2 })
        .expect(201);

      await request(httpServer)
        .post('/cart/items')
        .set('x-guest-id', guestId)
        .send({ productVariantId: variantMergeId, quantity: 3 })
        .expect(201);

      const mergeRes = await request(httpServer)
        .post('/cart/merge')
        .set('Authorization', `Bearer ${buyer1Token}`)
        .send({ guestId })
        .expect(200);

      const body = mergeRes.body as MergeCartResponseBody;
      const mergedItem = body.cart.items.find(
        (i) => i.productVariantId === variantMergeId,
      );
      expect(mergedItem?.quantity).toBe(3);
      expect(body.warnings.length).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // 5. PO PARTIAL/FULL RECEIVE & WEIGHTED-AVERAGE COST PRICE
  // =========================================================================

  describe('5. Purchasing: PO Partial/Full Receive & Weighted-Average costPrice', () => {
    it('tracks incoming, handles partial & full receive, and recalculates weighted-average costPrice', async () => {
      // Starting state: onHand = 10, costPrice = 10.00
      const createRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          supplierId: supplierAId,
          warehouseId: whA1Id,
          poNumber: `PO-TEST-${runId}`,
          items: [
            {
              variantId: variantPoId,
              quantityOrdered: 10,
              unitCost: 20,
            },
          ],
        })
        .expect(201);

      const createdPo = createRes.body as PurchaseOrderResponseBody;
      expect(createdPo.status).toBe(PurchaseOrderStatus.draft);
      const firstCreatedPoItem = createdPo.items[0];
      expect(firstCreatedPoItem).toBeDefined();
      const poItemId = firstCreatedPoItem!.id;

      // Mark ordered → incoming becomes 10
      const orderedRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders/${createdPo.id}/order`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(201);

      expect((orderedRes.body as PurchaseOrderResponseBody).status).toBe(
        PurchaseOrderStatus.ordered,
      );

      let level = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(level.incoming).toBe(10);
      expect(level.onHand).toBe(10);

      // Partial receive: 5 units @ $20.00
      // Weighted avg = (10 * 10.00 + 5 * 20.00) / 15 = 200 / 15 = 13.33
      const partialRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders/${createdPo.id}/receive`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', `po-recv-1-${runId}`)
        .send({
          items: [{ purchaseOrderItemId: poItemId, quantityReceived: 5 }],
        })
        .expect(201);

      const partialPo = partialRes.body as PurchaseOrderResponseBody;
      expect(partialPo.status).toBe(PurchaseOrderStatus.partially_received);
      expect(partialPo.items[0]?.quantityReceived).toBe(5);

      level = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(level.onHand).toBe(15);
      expect(level.incoming).toBe(5);

      let variant = await prisma.productVariant.findUniqueOrThrow({
        where: { id: variantPoId },
      });
      expect(Number(variant.costPrice)).toBe(13.33);

      // Full receive remaining 5 units @ $20.00
      // Weighted avg = (15 * 13.33 + 5 * 20.00) / 20 = 299.95 / 20 = 15.00
      const fullRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders/${createdPo.id}/receive`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', `po-recv-2-${runId}`)
        .send({})
        .expect(201);

      const fullPo = fullRes.body as PurchaseOrderResponseBody;
      expect(fullPo.status).toBe(PurchaseOrderStatus.received);
      expect(fullPo.receivedAt).not.toBeNull();
      expect(fullPo.items[0]?.quantityReceived).toBe(10);

      level = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(level.onHand).toBe(20);
      expect(level.incoming).toBe(0);

      variant = await prisma.productVariant.findUniqueOrThrow({
        where: { id: variantPoId },
      });
      expect(Number(variant.costPrice)).toBe(15);

      // Verify StockMovement(po_receive) rows were recorded
      const movements = await prisma.stockMovement.findMany({
        where: {
          vendorId: vendorAId,
          variantId: variantPoId,
          referenceId: createdPo.id,
        },
      });
      expect(movements).toHaveLength(2);
    });

    it('releases remaining incoming stock when an ordered PO is cancelled', async () => {
      const createRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          supplierId: supplierAId,
          warehouseId: whA1Id,
          poNumber: `PO-CANCEL-${runId}`,
          items: [
            {
              variantId: variantPoId,
              quantityOrdered: 7,
              unitCost: 18,
            },
          ],
        })
        .expect(201);

      const poId = (createRes.body as PurchaseOrderResponseBody).id;

      await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders/${poId}/order`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(201);

      let level = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(level.incoming).toBe(7);

      const cancelRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/purchase-orders/${poId}/cancel`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(201);

      expect((cancelRes.body as PurchaseOrderResponseBody).status).toBe(
        PurchaseOrderStatus.cancelled,
      );

      level = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(level.incoming).toBe(0);
    });
  });

  // =========================================================================
  // 6. STOCK TRANSFERS, ANALYTICS, CUSTOMERS CRM & AUDIT LOGS
  // =========================================================================

  describe('6. Stock Transfers, Analytics, Customers CRM & Audit Logs', () => {
    it('executes full inter-warehouse stock transfer lifecycle (create -> dispatch -> complete) and draft cancel', async () => {
      const beforeSrc = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });

      const createRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/transfers`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          fromWarehouseId: whA1Id,
          toWarehouseId: whA2Id,
          notes: 'Rebalance stock',
          items: [{ variantId: variantPoId, quantity: 4 }],
        })
        .expect(201);

      const transferId = (createRes.body as { id: string }).id;

      await request(httpServer)
        .post(`/vendors/${vendorAId}/transfers/${transferId}/dispatch`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', `tr-disp-${runId}`)
        .expect(201);

      const afterDispatchSrc = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA1Id,
          },
        },
      });
      expect(afterDispatchSrc.onHand).toBe(beforeSrc.onHand - 4);

      await request(httpServer)
        .post(`/vendors/${vendorAId}/transfers/${transferId}/complete`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('Idempotency-Key', `tr-comp-${runId}`)
        .expect(201);

      const afterCompleteDst = await prisma.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_warehouseId: {
            variantId: variantPoId,
            warehouseId: whA2Id,
          },
        },
      });
      expect(afterCompleteDst.onHand).toBe(4);

      // Draft cancel
      const draftRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/transfers`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          fromWarehouseId: whA1Id,
          toWarehouseId: whA2Id,
          items: [{ variantId: variantPoId, quantity: 1 }],
        })
        .expect(201);

      const draftId = (draftRes.body as { id: string }).id;
      const cancelledRes = await request(httpServer)
        .post(`/vendors/${vendorAId}/transfers/${draftId}/cancel`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(201);

      expect((cancelledRes.body as { status: string }).status).toBe(
        'cancelled',
      );
    });

    it('returns vendor analytics, reorder queue, customers CRM, and audit logs', async () => {
      const overviewRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/analytics/overview`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);

      const overview = overviewRes.body as {
        gmv: number;
        orderCount: number;
        lowStockCount: number;
        inventoryValuation: number;
      };
      expect(overview.orderCount).toBeGreaterThanOrEqual(3);
      expect(overview.gmv).toBeGreaterThan(0);
      expect(overview.lowStockCount).toBeGreaterThanOrEqual(1);
      expect(overview.inventoryValuation).toBeGreaterThan(0);

      const seriesRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/analytics/sales-series?granularity=day`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);
      expect(Array.isArray(seriesRes.body)).toBe(true);
      expect((seriesRes.body as unknown[]).length).toBeGreaterThanOrEqual(1);

      const topRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/analytics/top-products?limit=5`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);
      const topBody = topRes.body as {
        data: unknown[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      };
      expect(Array.isArray(topBody.data)).toBe(true);
      expect(topBody.data.length).toBeGreaterThanOrEqual(1);
      expect(topBody.meta.total).toBeGreaterThanOrEqual(1);

      const reorderRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/analytics/reorder-queue`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);
      expect(
        (reorderRes.body as { data: unknown[] }).data.length,
      ).toBeGreaterThanOrEqual(1);

      const customersRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/customers`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);
      const customers = customersRes.body as {
        data: { userId: string; orderCount: number; totalSpent: number }[];
      };
      expect(customers.data.length).toBeGreaterThanOrEqual(2);

      const custOrdersRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/customers/${buyer1Id}/orders`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);
      expect(
        (custOrdersRes.body as { data: unknown[] }).data.length,
      ).toBeGreaterThanOrEqual(1);

      const auditRes = await request(httpServer)
        .get(`/vendors/${vendorAId}/audit-logs`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .expect(200);
      expect(
        (auditRes.body as { data: unknown[] }).data.length,
      ).toBeGreaterThan(0);
    });
  });
});
