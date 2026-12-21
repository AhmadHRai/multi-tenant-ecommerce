import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CouponType, Prisma, VendorStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { attachVendorScopingMock } from '../../common/prisma/prisma-mock.helper';
import { CouponsService } from './coupons.service';

describe('CouponsService', () => {
  let service: CouponsService;
  let prismaMock: {
    coupon: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      coupon: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    attachVendorScopingMock(prismaMock);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CouponsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<CouponsService>(CouponsService);
  });

  it('creates a percentage coupon with Prisma.Decimal value and minSubtotal', async () => {
    prismaMock.coupon.findUnique.mockResolvedValue(null);
    prismaMock.coupon.create.mockResolvedValue({
      id: 'cpn-1',
      vendorId: 'vendor-1',
      code: 'SAVE15',
      type: CouponType.percentage,
      value: new Prisma.Decimal(15),
      minSubtotal: new Prisma.Decimal(50),
    });

    const result = await service.create('vendor-1', {
      code: 'SAVE15',
      type: CouponType.percentage,
      value: 15,
      minSubtotal: 50,
    });

    expect(result.code).toBe('SAVE15');
    expect(prismaMock.coupon.create).toHaveBeenCalledWith({
      data: {
        vendorId: 'vendor-1',
        code: 'SAVE15',
        type: CouponType.percentage,
        value: new Prisma.Decimal(15),
        minSubtotal: new Prisma.Decimal(50),
      },
    });
  });

  it('rejects duplicate coupon code for the same vendor', async () => {
    prismaMock.coupon.findUnique.mockResolvedValue({
      id: 'cpn-existing',
      vendorId: 'vendor-1',
      code: 'SAVE15',
    });

    await expect(
      service.create('vendor-1', {
        code: 'SAVE15',
        type: CouponType.fixed,
        value: 10,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaMock.coupon.create).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when coupon does not belong to vendor', async () => {
    prismaMock.coupon.findUnique.mockResolvedValue({
      id: 'cpn-1',
      vendorId: 'other-vendor',
      code: 'OTHER',
    });

    await expect(service.findOne('vendor-1', 'cpn-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  describe('validateCoupon', () => {
    const baseCoupon = {
      id: 'cpn-1',
      vendorId: 'vendor-1',
      code: 'SAVE20',
      type: CouponType.percentage,
      value: new Prisma.Decimal(20),
      minSubtotal: new Prisma.Decimal(50),
      startsAt: new Date(Date.now() - 60_000),
      expiresAt: new Date(Date.now() + 60_000),
      maxUses: 10,
      usesCount: 2,
      isActive: true,
      vendor: { status: VendorStatus.active },
    };

    it('validates an active percentage coupon and computes expected percentage discount', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(baseCoupon);

      const coupon = await service.validateCoupon('vendor-1', 'SAVE20', 100);

      expect(coupon.id).toBe('cpn-1');
      const discount = new Prisma.Decimal(100)
        .mul(coupon.value)
        .div(100)
        .toDecimalPlaces(2);
      expect(discount.toFixed(2)).toBe('20.00');
    });

    it('validates an active fixed-amount coupon and preserves fixed discount value', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        code: 'FLAT15',
        type: CouponType.fixed,
        value: new Prisma.Decimal(15),
        minSubtotal: new Prisma.Decimal(40),
      });

      const coupon = await service.validateCoupon('vendor-1', 'FLAT15', 40);

      expect(coupon.type).toBe(CouponType.fixed);
      expect(coupon.value.toFixed(2)).toBe('15.00');
    });

    it('rejects unknown coupon code', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(null);

      await expect(
        service.validateCoupon('vendor-1', 'NOPE', 100),
      ).rejects.toThrow('Invalid coupon code');
    });

    it('rejects coupon when vendor store is not active', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        vendor: { status: VendorStatus.suspended },
      });

      await expect(
        service.validateCoupon('vendor-1', 'SAVE20', 100),
      ).rejects.toThrow('Store is currently unavailable');
    });

    it('rejects inactive coupon', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        isActive: false,
      });

      await expect(
        service.validateCoupon('vendor-1', 'SAVE20', 100),
      ).rejects.toThrow('Coupon is inactive');
    });

    it('rejects coupon before startsAt', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        startsAt: new Date(Date.now() + 60_000),
      });

      await expect(
        service.validateCoupon('vendor-1', 'SAVE20', 100),
      ).rejects.toThrow('Coupon is not yet active');
    });

    it('rejects expired coupon', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        expiresAt: new Date(Date.now() - 60_000),
      });

      await expect(
        service.validateCoupon('vendor-1', 'SAVE20', 100),
      ).rejects.toThrow('Coupon has expired');
    });

    it('rejects coupon when maxUses has been reached', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        maxUses: 5,
        usesCount: 5,
      });

      await expect(
        service.validateCoupon('vendor-1', 'SAVE20', 100),
      ).rejects.toThrow('Coupon usage limit reached');
    });

    it('rejects coupon when subtotal is below minSubtotal', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        ...baseCoupon,
        minSubtotal: new Prisma.Decimal(75),
      });

      await expect(
        service.validateCoupon('vendor-1', 'SAVE20', 74.99),
      ).rejects.toThrow('Subtotal must be at least 75.00 to use this coupon');
    });
  });
});
