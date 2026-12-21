import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotificationType,
  ProductStatus,
  ReviewStatus,
  VendorStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  let service: ReviewsService;
  let prismaMock: {
    product: { findUnique: jest.Mock; update: jest.Mock };
    review: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
      update: jest.Mock;
      groupBy: jest.Mock;
      aggregate: jest.Mock;
    };
    orderItem: { findUnique: jest.Mock };
    vendorMember: { findMany: jest.Mock };
    notification: { createMany: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { log: jest.Mock };

  beforeEach(async () => {
    auditMock = { log: jest.fn().mockResolvedValue(undefined) };
    prismaMock = {
      product: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      review: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _avg: { rating: 0 }, _count: { rating: 0 } }),
      },
      orderItem: {
        findUnique: jest.fn(),
      },
      vendorMember: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      notification: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn((fn: (tx: typeof prismaMock) => Promise<unknown>) =>
        fn(prismaMock),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('blocks vendors from overriding a platform-moderated review (403)', async () => {
    prismaMock.review.findUnique.mockResolvedValue({
      id: 'rev-1',
      productId: 'prod-1',
      status: ReviewStatus.removed,
      moderatedByPlatform: true,
      product: { id: 'prod-1', vendorId: 'vendor-1' },
    });

    await expect(
      service.updateStatus(
        'rev-1',
        { status: ReviewStatus.published },
        'vendor-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.review.update).not.toHaveBeenCalled();
  });

  it('sets moderatedByPlatform=true and writes AuditLog on admin removal', async () => {
    prismaMock.review.findUnique.mockResolvedValue({
      id: 'rev-1',
      productId: 'prod-1',
      status: ReviewStatus.published,
      moderatedByPlatform: false,
      product: { id: 'prod-1', vendorId: 'vendor-1' },
    });
    prismaMock.review.update.mockResolvedValue({
      id: 'rev-1',
      productId: 'prod-1',
      status: ReviewStatus.removed,
      moderatedByPlatform: true,
      moderationReason: 'Spam',
    });

    await service.updateStatus(
      'rev-1',
      { status: ReviewStatus.removed, reason: 'Spam' },
      undefined,
      'admin-1',
    );

    const expectedData: unknown = expect.objectContaining({
      status: ReviewStatus.removed,
      moderatedByPlatform: true,
      moderationReason: 'Spam',
    });
    expect(prismaMock.review.update).toHaveBeenCalledWith({
      where: { id: 'rev-1' },
      data: expectedData,
    });
    const expectedAudit: unknown = expect.objectContaining({
      actorId: 'admin-1',
      action: 'review.status_updated_by_admin',
      entityId: 'rev-1',
    });
    expect(auditMock.log).toHaveBeenCalledWith(prismaMock, expectedAudit);
  });

  it('blocks buyer upsertReview when review was moderated by platform staff', async () => {
    prismaMock.orderItem.findUnique.mockResolvedValue({
      id: 'oi-1',
      order: { userId: 'buyer-1', vendorId: 'vendor-1', status: 'delivered' },
      variant: { productId: 'prod-1', product: { title: 'Test' } },
    });
    prismaMock.review.findUnique.mockResolvedValue({
      moderatedByPlatform: true,
    });

    await expect(
      service.upsertReview('buyer-1', {
        productId: 'prod-1',
        orderItemId: 'oi-1',
        rating: 5,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('hides public reviews and aggregates when product or vendor is not active/published', async () => {
    prismaMock.product.findUnique.mockResolvedValue({
      status: ProductStatus.published,
      vendor: { status: VendorStatus.suspended },
    });

    await expect(service.findByProduct('prod-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.getAggregates('prod-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('batches vendor owner notifications with createMany instead of per-member inserts', async () => {
    prismaMock.vendorMember.findMany.mockResolvedValue([
      { userId: 'owner-1' },
      { userId: 'owner-2' },
    ]);

    await service.notifyVendorOwner(
      'vendor-1',
      NotificationType.review_received,
      'New review',
      '/dashboard/reviews',
    );

    expect(prismaMock.notification.createMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: [
        {
          userId: 'owner-1',
          type: NotificationType.review_received,
          message: 'New review',
          link: '/dashboard/reviews',
        },
        {
          userId: 'owner-2',
          type: NotificationType.review_received,
          message: 'New review',
          link: '/dashboard/reviews',
        },
      ],
    });
  });
});
