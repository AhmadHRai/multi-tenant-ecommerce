import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  let service: AuditService;
  let prismaMock: {
    auditLog: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      auditLog: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  describe('log', () => {
    it('creates an audit log entry with serialized before/after JSON and defaults', async () => {
      const txMock = {
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      };

      await service.log(txMock as unknown as PrismaTransactionClient, {
        actorId: 'user-1',
        vendorId: 'vendor-1',
        action: 'order.cancelled',
        entityType: 'Order',
        entityId: 'ord-1',
        before: { status: 'pending' },
        after: { status: 'cancelled' },
        ipAddress: '10.0.0.1',
      });

      expect(txMock.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: 'user-1',
          vendorId: 'vendor-1',
          action: 'order.cancelled',
          entityType: 'Order',
          entityId: 'ord-1',
          before: { status: 'pending' },
          after: { status: 'cancelled' },
          ipAddress: '10.0.0.1',
        },
      });
    });

    it('maps null before/after values to Prisma.JsonNull and omits vendorId/ipAddress as null', async () => {
      await service.log(prismaMock as unknown as PrismaService, {
        actorId: 'admin-1',
        action: 'user.deleted',
        entityType: 'User',
        entityId: 'u-2',
        before: null,
      });

      expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: 'admin-1',
          vendorId: null,
          action: 'user.deleted',
          entityType: 'User',
          entityId: 'u-2',
          before: Prisma.JsonNull,
          after: undefined,
          ipAddress: null,
        },
      });
    });
  });

  describe('findPaginated', () => {
    it('applies optional filters and returns paginated metadata', async () => {
      const rows = [
        {
          id: 'log-1',
          actorId: 'user-1',
          vendorId: 'vendor-1',
          action: 'order.placed',
          entityType: 'Order',
          entityId: 'ord-1',
          before: null,
          after: { status: 'confirmed' },
          ipAddress: null,
          createdAt: new Date(),
          actor: { id: 'user-1', name: 'Alice', email: 'alice@example.com' },
        },
      ];
      prismaMock.auditLog.findMany.mockResolvedValue(rows);
      prismaMock.auditLog.count.mockResolvedValue(25);

      const res = await service.findPaginated({
        vendorId: 'vendor-1',
        action: 'order.placed',
        entityType: 'Order',
        actorId: 'user-1',
        page: 2,
        limit: 10,
      });

      expect(prismaMock.auditLog.findMany).toHaveBeenCalledWith({
        where: {
          vendorId: 'vendor-1',
          action: 'order.placed',
          entityType: 'Order',
          actorId: 'user-1',
        },
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(res.data).toEqual(rows);
      expect(res.meta).toEqual({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
      });
    });
  });
});
