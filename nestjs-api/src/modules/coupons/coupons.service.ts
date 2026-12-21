import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, VendorStatus } from '@prisma/client';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(vendorId: string, createCouponDto: CreateCouponDto) {
    const db = this.prisma.forVendor(vendorId);
    const existing = await db.coupon.findUnique({
      where: {
        vendorId_code: {
          vendorId,
          code: createCouponDto.code,
        },
      },
    });

    if (existing) {
      throw new BadRequestException(
        'Coupon with this code already exists for this vendor',
      );
    }

    const { value, minSubtotal, ...rest } = createCouponDto;

    return db.coupon.create({
      data: {
        vendorId,
        ...rest,
        value: new Prisma.Decimal(value),
        minSubtotal:
          minSubtotal !== undefined ? new Prisma.Decimal(minSubtotal) : null,
      },
    });
  }

  async findAll(vendorId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const db = this.prisma.forVendor(vendorId);
    const where = { vendorId };

    const [items, total] = await Promise.all([
      db.coupon.findMany({
        where,
        skip,
        take: limit,
        orderBy: { code: 'asc' },
      }),
      db.coupon.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOne(vendorId: string, id: string) {
    const coupon = await this.prisma.forVendor(vendorId).coupon.findUnique({
      where: { id },
    });

    if (!coupon || coupon.vendorId !== vendorId) {
      throw new NotFoundException('Coupon not found');
    }

    return coupon;
  }

  async update(vendorId: string, id: string, updateCouponDto: UpdateCouponDto) {
    await this.findOne(vendorId, id);
    const db = this.prisma.forVendor(vendorId);

    if (updateCouponDto.code) {
      const existing = await db.coupon.findUnique({
        where: {
          vendorId_code: {
            vendorId,
            code: updateCouponDto.code,
          },
        },
      });

      if (existing && existing.id !== id) {
        throw new BadRequestException(
          'Coupon with this code already exists for this vendor',
        );
      }
    }

    const { value, minSubtotal, ...rest } = updateCouponDto;

    return db.coupon.update({
      where: { id },
      data: {
        ...rest,
        ...(value !== undefined ? { value: new Prisma.Decimal(value) } : {}),
        ...(minSubtotal !== undefined
          ? { minSubtotal: new Prisma.Decimal(minSubtotal) }
          : {}),
      },
    });
  }

  async remove(vendorId: string, id: string) {
    await this.findOne(vendorId, id);
    return this.prisma.forVendor(vendorId).coupon.delete({
      where: { id },
    });
  }

  async validateCoupon(vendorId: string, code: string, subtotal: number) {
    const coupon = await this.prisma.coupon.findUnique({
      where: {
        vendorId_code: {
          vendorId,
          code,
        },
      },
      include: {
        vendor: { select: { status: true } },
      },
    });

    if (!coupon) {
      throw new BadRequestException('Invalid coupon code');
    }

    if (coupon.vendor.status !== VendorStatus.active) {
      throw new BadRequestException('Store is currently unavailable');
    }

    if (!coupon.isActive) {
      throw new BadRequestException('Coupon is inactive');
    }

    const now = new Date();

    if (coupon.startsAt && coupon.startsAt > now) {
      throw new BadRequestException('Coupon is not yet active');
    }

    if (coupon.expiresAt && coupon.expiresAt < now) {
      throw new BadRequestException('Coupon has expired');
    }

    if (coupon.maxUses !== null && coupon.usesCount >= coupon.maxUses) {
      throw new BadRequestException('Coupon usage limit reached');
    }

    const subtotalDec = new Prisma.Decimal(subtotal);
    if (
      coupon.minSubtotal !== null &&
      subtotalDec.lessThan(coupon.minSubtotal)
    ) {
      throw new BadRequestException(
        `Subtotal must be at least ${coupon.minSubtotal.toFixed(2)} to use this coupon`,
      );
    }

    return coupon;
  }
}
