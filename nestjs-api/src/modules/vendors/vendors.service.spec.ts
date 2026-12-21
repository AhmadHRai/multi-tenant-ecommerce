import {
  BadRequestException,
  ConflictException,
  NotFoundException,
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
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { VendorsService } from './vendors.service';
import { VendorMembersService } from './vendor-members.service';

describe('VendorsService admin hardening & redaction', () => {
  let service: VendorsService;
  let prismaMock: {
    vendor: {
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    warehouse: { findFirst: jest.Mock; create: jest.Mock };
    vendorMember: { findMany: jest.Mock; deleteMany: jest.Mock };
    product: { updateMany: jest.Mock };
    order: { count: jest.Mock };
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
      vendor: {
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      warehouse: {
        findFirst: jest.fn().mockResolvedValue({ id: 'wh-1' }),
        create: jest.fn(),
      },
      vendorMember: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      product: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      order: { count: jest.fn().mockResolvedValue(0) },
      notification: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn((fn: (tx: typeof prismaMock) => Promise<unknown>) =>
        fn(prismaMock),
      ),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        VendorsService,
        VendorMembersService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
        { provide: OutboxService, useValue: outboxMock },
      ],
    }).compile();

    service = moduleRef.get(VendorsService);
  });

  it('redacts non-active (suspended/pending) vendor details on findBySlug and 404s deleted vendors', async () => {
    const now = new Date();
    prismaMock.vendor.findUnique.mockResolvedValueOnce({
      id: 'v-1',
      slug: 'bad-store',
      name: 'Bad Store',
      status: VendorStatus.suspended,
      description: 'Secret description',
      aboutText: 'About',
      theme: { themeName: 'dark' },
      suspensionReason: 'Internal admin note',
      createdAt: now,
      updatedAt: now,
    });

    const redacted = await service.findBySlug('bad-store');
    expect(redacted.status).toBe(VendorStatus.suspended);
    expect(redacted.name).toBe('Bad Store');
    expect(redacted.description).toBeNull();
    expect(redacted.theme).toBeNull();
    expect(redacted.suspensionReason).toBeNull();

    prismaMock.vendor.findUnique.mockResolvedValueOnce({
      id: 'v-2',
      slug: 'deleted-store',
      status: VendorStatus.deleted,
    });
    await expect(service.findBySlug('deleted-store')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects setting deleted via updateStatus and rejects modifying deleted vendors', async () => {
    await expect(
      service.updateStatus('v-1', { status: VendorStatus.deleted }, 'admin-1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    prismaMock.vendor.findUnique.mockResolvedValueOnce({
      id: 'v-1',
      status: VendorStatus.deleted,
    });
    await expect(
      service.updateStatus('v-1', { status: VendorStatus.active }, 'admin-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('persists suspensionReason and notifies active owners on vendor suspension', async () => {
    prismaMock.vendor.findUnique.mockResolvedValueOnce({
      id: 'v-1',
      name: 'Acme',
      status: VendorStatus.active,
      suspensionReason: null,
    });
    prismaMock.vendor.update.mockResolvedValueOnce({
      id: 'v-1',
      name: 'Acme',
      status: VendorStatus.suspended,
      suspensionReason: 'Counterfeit goods',
    });
    prismaMock.vendorMember.findMany.mockResolvedValueOnce([
      { userId: 'owner-1' },
    ]);

    await service.updateStatus(
      'v-1',
      { status: VendorStatus.suspended, reason: 'Counterfeit goods' },
      'admin-1',
    );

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
          type: NotificationType.vendor_suspended,
        }),
      ],
    });
    expect(outboxMock.enqueue).toHaveBeenCalled();
  });

  it('soft-deletes vendor instead of hard-deleting when purchaseOrders or stockMovements exist', async () => {
    prismaMock.vendor.findUnique.mockResolvedValueOnce({
      id: 'v-1',
      name: 'Acme',
      slug: 'acme',
      status: VendorStatus.suspended,
      _count: {
        orders: 0,
        purchaseOrders: 2,
        stockTransfers: 0,
        stockMovements: 0,
      },
    });
    prismaMock.vendor.update.mockResolvedValueOnce({});

    const res = await service.deleteVendorByAdmin('v-1', 'admin-1');
    expect(res.message).toContain('soft-deleted');
    expect(prismaMock.vendor.delete).not.toHaveBeenCalled();
    expect(prismaMock.product.updateMany).toHaveBeenCalledWith({
      where: {
        vendorId: 'v-1',
        status: { in: [ProductStatus.draft, ProductStatus.published] },
      },
      data: { status: ProductStatus.archived },
    });
    expect(auditMock.log).toHaveBeenCalledWith(
      prismaMock,
      expect.objectContaining({
        actorId: 'admin-1',
        action: 'vendor.deleted_by_admin',
      }),
    );
  });
});
