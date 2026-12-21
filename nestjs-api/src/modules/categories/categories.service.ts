import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { getCategoryDescendantIds } from '../../common/prisma/domain-helpers';
import { AuditService } from '../audit/audit.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from '@prisma/client';

export interface CategoryNode extends Category {
  children: CategoryNode[];
}

@Injectable()
export class CategoriesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async getTree(): Promise<CategoryNode[]> {
    const categories = await this.prisma.category.findMany();
    const categoryMap = new Map<string, CategoryNode>();

    categories.forEach((cat) =>
      categoryMap.set(cat.id, { ...cat, children: [] }),
    );

    const tree: CategoryNode[] = [];
    categories.forEach((cat) => {
      const node = categoryMap.get(cat.id);
      if (!node) return;

      if (cat.parentId) {
        const parent = categoryMap.get(cat.parentId);
        if (parent) {
          parent.children.push(node);
        }
      } else {
        tree.push(node);
      }
    });
    return tree;
  }

  async getBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: { children: true },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  async create(dto: CreateCategoryDto, actorId?: string) {
    let slug = dto.slug;
    if (!slug) {
      slug = dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
    }

    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (existing) {
      throw new BadRequestException('Category with this slug already exists');
    }

    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new BadRequestException('Parent category not found');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.category.create({
        data: {
          name: dto.name,
          slug,
          parentId: dto.parentId,
        },
      });
      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          action: 'category.created',
          entityType: 'Category',
          entityId: created.id,
          after: {
            name: created.name,
            slug: created.slug,
            parentId: created.parentId,
          },
        });
      }
      return created;
    });
  }

  async update(id: string, dto: UpdateCategoryDto, actorId?: string) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (dto.slug && dto.slug !== category.slug) {
      const existing = await this.prisma.category.findUnique({
        where: { slug: dto.slug },
      });
      if (existing) {
        throw new BadRequestException('Category with this slug already exists');
      }
    }

    if (dto.parentId) {
      if (dto.parentId === id) {
        throw new BadRequestException('Category cannot be its own parent');
      }
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new BadRequestException('Parent category not found');
      }
      const descendantIds = await getCategoryDescendantIds(this.prisma, id);
      if (descendantIds.includes(dto.parentId)) {
        throw new BadRequestException(
          'Cannot move a category under one of its own descendants',
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: dto,
      });
      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          action: 'category.updated',
          entityType: 'Category',
          entityId: id,
          before: {
            name: category.name,
            slug: category.slug,
            parentId: category.parentId,
          },
          after: {
            name: updated.name,
            slug: updated.slug,
            parentId: updated.parentId,
          },
        });
      }
      return updated;
    });
  }

  async remove(id: string, actorId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({ where: { id } });
      if (!category) {
        throw new NotFoundException('Category not found');
      }

      const [productCount, childCount] = await Promise.all([
        tx.product.count({ where: { categoryId: id } }),
        tx.category.count({ where: { parentId: id } }),
      ]);
      if (productCount > 0) {
        throw new ConflictException(
          'Cannot delete a category that still has products assigned to it',
        );
      }
      if (childCount > 0) {
        throw new ConflictException(
          'Cannot delete a category that still has child categories',
        );
      }

      const deleted = await tx.category.delete({
        where: { id },
      });
      if (actorId) {
        await this.audit.log(tx, {
          actorId,
          action: 'category.deleted',
          entityType: 'Category',
          entityId: id,
          before: {
            name: category.name,
            slug: category.slug,
            parentId: category.parentId,
          },
        });
      }
      return deleted;
    });
  }
}
