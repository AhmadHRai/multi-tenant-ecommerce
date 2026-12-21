import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  NotificationType,
  ProductStatus,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { attachVendorScopingMock } from '../../common/prisma/prisma-mock.helper';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { ProductsService } from './products.service';
import { ProductVariantsService } from './product-variants.service';
import { ProductsQueryService } from './products-query.service';
import { ProductModerationService } from './product-moderation.service';

describe('ProductsService moderation & vendor lock', () => {
  let service: ProductsService;
  let prismaMock: {
    product: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    vendor: { update: jest.Mock };
    orderItem: { count: jest.Mock };
    purchaseOrderItem: { count: jest.Mock };
    stockTransferItem: { count: jest.Mock };
    stockMovement: { count: jest.Mock };
    inventoryLevel: { count: jest.Mock };
    vendorMember: { findMany: jest.Mock };
    notification: { createMany: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { log: jest.Mock };
  let outboxMock: { enqueue: jest.Mock };

  beforeEach(async () => {
    auditMock = { log: jest.fn().mockResolvedValue(undefined) };
    outboxMock = { enqueue: jest.fn().mockResolvedValue(undefined) };
    prismaMock = {
      product: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn(),
        delete: jest.fn(),
      },
      vendor: { update: jest.fn().mockResolvedValue({}) },
      orderItem: { count: jest.fn().mockResolvedValue(0) },
      purchaseOrderItem: { count: jest.fn().mockResolvedValue(0) },
      stockTransferItem: { count: jest.fn().mockResolvedValue(0) },
      stockMovement: { count: jest.fn().mockResolvedValue(0) },
      inventoryLevel: { count: jest.fn().mockResolvedValue(0) },
      vendorMember: { findMany: jest.fn().mockResolvedValue([]) },
      notification: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'prod-1' }]),
      $transaction: jest.fn((fn: (tx: typeof prismaMock) => Promise<unknown>) =>
        fn(prismaMock),
      ),
    };
    (
      prismaMock as { withRetry?: <T>(fn: () => Promise<T>) => Promise<T> }
    ).withRetry = <T>(fn: () => Promise<T>) => fn();
    attachVendorScopingMock(prismaMock);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductsService,
        ProductVariantsService,
        ProductsQueryService,
        ProductModerationService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
        { provide: OutboxService, useValue: outboxMock },
      ],
    }).compile();

    service = moduleRef.get(ProductsService);
  });

  it('filters public product queries by active vendor status without leaking moderation fields', async () => {
    await service.findAllPublic({ page: 1, limit: 10 });

    const calls = prismaMock.product.findMany.mock.calls as unknown as Array<
      [{ where: Record<string, unknown>; select: Record<string, unknown> }]
    >;
    const arg = calls[0]?.[0];
    expect(arg).toBeDefined();
    expect(arg!.where).toMatchObject({
      status: ProductStatus.published,
      vendor: { status: VendorStatus.active },
    });
    expect(arg!.select.moderationReason).toBeUndefined();
    expect(arg!.select.moderatedById).toBeUndefined();
  });

  it('blocks vendors from creating or transitioning products to suspended', async () => {
    await expect(
      service.create('v-1', {
        categoryId: 'cat-1',
        title: 'Test',
        description: 'Desc',
        status: ProductStatus.suspended,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-1',
      vendorId: 'v-1',
      status: ProductStatus.draft,
      variants: [],
      images: [],
      category: {},
    });

    await expect(
      service.update('v-1', 'prod-1', { status: ProductStatus.suspended }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks ALL vendor edits, status changes, variant/image mutations, and soft-delete on suspended products', async () => {
    prismaMock.product.findUnique.mockResolvedValue({
      id: 'prod-1',
      vendorId: 'v-1',
      status: ProductStatus.suspended,
      variants: [],
      images: [],
      category: {},
    });

    await expect(
      service.update('v-1', 'prod-1', { title: 'Tampered Title' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.update('v-1', 'prod-1', { status: ProductStatus.published }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.softDelete('v-1', 'prod-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.addVariant('v-1', 'prod-1', {
        sku: 'SKU-NEW',
        price: 10,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.updateVariant('v-1', 'prod-1', 'var-1', { price: 12 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.removeVariant('v-1', 'prod-1', 'var-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.addImage('v-1', 'prod-1', { url: 'https://example.com/a.jpg' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.removeImage('v-1', 'prod-1', 'img-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a reason when suspending, blocks deleted vendors and suspended->archived, and notifies active owners', async () => {
    await expect(
      service.updateStatusByAdmin(
        'prod-1',
        { status: ProductStatus.suspended, reason: '   ' },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-1',
      vendorId: 'v-del',
      title: 'Deleted Vendor Item',
      status: ProductStatus.archived,
      vendor: { id: 'v-del', name: 'Gone', status: VendorStatus.deleted },
    });
    await expect(
      service.updateStatusByAdmin(
        'prod-1',
        { status: ProductStatus.published },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-1',
      vendorId: 'v-1',
      title: 'Suspended Listing',
      status: ProductStatus.suspended,
      vendor: { id: 'v-1', name: 'Acme', status: VendorStatus.active },
    });
    await expect(
      service.updateStatusByAdmin(
        'prod-1',
        { status: ProductStatus.archived },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-1',
      vendorId: 'v-1',
      title: 'Suspicious Listing',
      status: ProductStatus.published,
      moderationReason: null,
      vendor: { id: 'v-1', name: 'Acme', status: VendorStatus.active },
    });
    prismaMock.product.update.mockResolvedValueOnce({
      id: 'prod-1',
      status: ProductStatus.suspended,
      moderationReason: 'Counterfeit',
    });
    prismaMock.vendorMember.findMany.mockResolvedValueOnce([
      { userId: 'owner-1' },
    ]);

    const updated = await service.updateStatusByAdmin(
      'prod-1',
      { status: ProductStatus.suspended, reason: 'Counterfeit' },
      'admin-1',
    );

    expect(updated.status).toBe(ProductStatus.suspended);
    expect(prismaMock.vendorMember.findMany).toHaveBeenCalledWith({
      where: {
        vendorId: 'v-1',
        status: VendorMemberStatus.active,
        role: { slug: 'owner' },
        user: { status: UserStatus.active },
      },
      select: { userId: true },
    });
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: 'owner-1',
          type: NotificationType.product_suspended,
        }),
      ],
    });
    expect(outboxMock.enqueue).toHaveBeenCalled();
    expect(auditMock.log).toHaveBeenCalled();
  });

  it('blocks deleting published or history-linked products, cleans featuredProductIds, and deletes clean products', async () => {
    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-pub',
      vendorId: 'v-1',
      title: 'Live',
      status: ProductStatus.published,
      vendor: { featuredProductIds: [] },
      variants: [],
    });
    await expect(
      service.deleteByAdmin('prod-pub', 'admin-1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-1',
      vendorId: 'v-1',
      title: 'With History',
      status: ProductStatus.suspended,
      vendor: { featuredProductIds: [] },
      variants: [{ id: 'var-1' }],
    });
    prismaMock.purchaseOrderItem.count.mockResolvedValueOnce(1);

    await expect(
      service.deleteByAdmin('prod-1', 'admin-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prismaMock.product.delete).not.toHaveBeenCalled();

    prismaMock.product.findUnique.mockResolvedValueOnce({
      id: 'prod-2',
      vendorId: 'v-1',
      title: 'Clean Listing',
      status: ProductStatus.suspended,
      vendor: { featuredProductIds: ['prod-2', 'prod-other'] },
      variants: [{ id: 'var-2' }],
    });
    prismaMock.purchaseOrderItem.count.mockResolvedValueOnce(0);
    prismaMock.product.delete.mockResolvedValueOnce({});

    const res = await service.deleteByAdmin('prod-2', 'admin-1');
    expect(res.success).toBe(true);
    expect(prismaMock.vendor.update).toHaveBeenCalledWith({
      where: { id: 'v-1' },
      data: { featuredProductIds: ['prod-other'] },
    });
    expect(prismaMock.product.delete).toHaveBeenCalledWith({
      where: { id: 'prod-2' },
    });
    expect(auditMock.log).toHaveBeenCalled();
  });
});
