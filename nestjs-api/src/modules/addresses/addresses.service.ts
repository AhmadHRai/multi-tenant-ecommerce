import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
} from '../../common/dto/pagination.dto';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';

@Injectable()
export class AddressesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreateAddressDto) {
    const existingAddressesCount = await this.prisma.address.count({
      where: { userId },
    });

    // If it's the first address, it must be default. Otherwise, respect dto value or default to false.
    const isDefault =
      existingAddressesCount === 0 ? true : (dto.isDefault ?? false);

    return this.prisma.$transaction(async (tx) => {
      if (isDefault) {
        // Clear existing defaults
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          ...dto,
          userId,
          isDefault,
        },
      });
    });
  }

  async findAll(userId: string, query: PaginationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { userId };

    const [items, total] = await Promise.all([
      this.prisma.address.findMany({
        where,
        skip,
        take: limit,
        orderBy: { isDefault: 'desc' },
      }),
      this.prisma.address.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOne(userId: string, id: string) {
    const address = await this.prisma.address.findFirst({
      where: { id, userId },
    });

    if (!address) {
      throw new NotFoundException('Address not found');
    }

    return address;
  }

  async update(userId: string, id: string, dto: UpdateAddressDto) {
    // Verify existence
    await this.findOne(userId, id);

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        // Clear other defaults
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id },
        data: dto,
      });
    });
  }

  async remove(userId: string, id: string) {
    const address = await this.findOne(userId, id);

    return this.prisma.$transaction(async (tx) => {
      await tx.address.delete({
        where: { id },
      });

      // If we deleted the default address, set another address as default if any exist
      if (address.isDefault) {
        const nextAddress = await tx.address.findFirst({
          where: { userId },
          orderBy: { id: 'asc' }, // fallback pick
        });

        if (nextAddress) {
          await tx.address.update({
            where: { id: nextAddress.id },
            data: { isDefault: true },
          });
        }
      }

      return { success: true };
    });
  }
}
