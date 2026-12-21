import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StoreSectionType } from '@prisma/client';

export class StoreSectionProductImageDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty({ type: String, nullable: true })
  variantId: string | null;

  @ApiProperty()
  url: string;

  @ApiProperty()
  order: number;
}

export class ResolvedSectionProductDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ type: String, nullable: true })
  basePrice: string | null;

  @ApiPropertyOptional()
  fastDelivery?: boolean;

  @ApiPropertyOptional()
  freeShipping?: boolean;

  @ApiProperty()
  avgRating: number;

  @ApiProperty({ type: [StoreSectionProductImageDto] })
  images: StoreSectionProductImageDto[];

  @ApiPropertyOptional()
  vendorId?: string;

  @ApiPropertyOptional()
  categoryId?: string;
}

export class ResolvedSectionCategoryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;
}

export class ResolvedTestimonialUserDto {
  @ApiProperty()
  name: string;
}

export class ResolvedTestimonialProductDto {
  @ApiProperty()
  title: string;
}

export class ResolvedSectionTestimonialDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  title: string | null;

  @ApiProperty({ type: String, nullable: true })
  body: string | null;

  @ApiProperty()
  rating: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ type: ResolvedTestimonialUserDto })
  user: ResolvedTestimonialUserDto;

  @ApiProperty({ type: ResolvedTestimonialProductDto })
  product: ResolvedTestimonialProductDto;
}

export class StoreSectionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty({ enum: StoreSectionType })
  type: StoreSectionType;

  @ApiProperty({ type: String, nullable: true })
  title: string | null;

  @ApiProperty()
  order: number;

  @ApiProperty()
  isVisible: boolean;

  @ApiProperty({ type: 'object', additionalProperties: true })
  config: Record<string, unknown>;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class ResolvedStoreSectionDto extends StoreSectionDto {
  @ApiPropertyOptional({ type: [ResolvedSectionProductDto] })
  resolvedProducts?: ResolvedSectionProductDto[];

  @ApiPropertyOptional({ type: [ResolvedSectionCategoryDto] })
  resolvedCategories?: ResolvedSectionCategoryDto[];

  @ApiPropertyOptional({ type: [ResolvedSectionTestimonialDto] })
  resolvedTestimonials?: ResolvedSectionTestimonialDto[];
}

export class UpdateSocialLinksResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  socialLinks: Record<string, string>;
}
