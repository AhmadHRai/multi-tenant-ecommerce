import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  PaginationQueryDto,
  buildPaginatedResponse,
  resolvePagination,
} from '../../common/dto/pagination.dto';
import { CreateAttributeDto } from './dto/create-attribute.dto';

@Injectable()
export class AttributesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async create(createAttributeDto: CreateAttributeDto, actorId?: string) {
    const existing = await this.prisma.attributeDefinition.findUnique({
      where: { name: createAttributeDto.name },
    });

    if (existing) {
      throw new ConflictException(
        `Attribute definition with name "${createAttributeDto.name}" already exists.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.attributeDefinition.create({
        data: {
          name: createAttributeDto.name,
        },
      });
      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          action: 'attribute.created',
          entityType: 'AttributeDefinition',
          entityId: created.id,
          after: { name: created.name },
        });
      }
      return created;
    });
  }

  async findAll(query?: PaginationQueryDto) {
    const { page, limit, skip } = resolvePagination(query);

    const [items, total] = await Promise.all([
      this.prisma.attributeDefinition.findMany({
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.attributeDefinition.count(),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async remove(id: string, actorId?: string) {
    const existing = await this.prisma.attributeDefinition.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(
        `Attribute definition with id ${id} not found`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.attributeDefinition.delete({
        where: { id },
      });
      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          action: 'attribute.deleted',
          entityType: 'AttributeDefinition',
          entityId: id,
          before: { name: existing.name },
        });
      }
      return deleted;
    });
  }
}
