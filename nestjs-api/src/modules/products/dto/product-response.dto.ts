import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductStatus } from '@prisma/client';

export class ProductImageVariantSkuDto {
  @ApiProperty()
  sku: string;
}

export class ProductImageResponseDto {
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

  @ApiPropertyOptional({ type: ProductImageVariantSkuDto, nullable: true })
  variant?: ProductImageVariantSkuDto | null;
}

export class ProductVariantResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ type: String, example: '29.99' })
  price: string;

  @ApiProperty({ type: String, nullable: true })
  compareAtPrice: string | null;

  @ApiProperty({ type: String, example: '12.00' })
  costPrice: string;

  @ApiProperty({ type: String, nullable: true })
  barcode: string | null;

  @ApiProperty()
  trackInventory: boolean;

  @ApiProperty()
  stock: number;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  attributes: Record<string, unknown> | null;

  @ApiProperty()
  isDefault: boolean;
}

export class ProductCategorySummaryDto {
  @ApiPropertyOptional()
  id?: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  parentId?: string | null;
}

export class ProductVendorSummaryDto {
  @ApiPropertyOptional()
  id?: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl?: string | null;
}

export class ProductBaseResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  categoryId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ type: String, nullable: true })
  specifications: string | null;

  @ApiProperty({ enum: ProductStatus })
  status: ProductStatus;

  @ApiPropertyOptional({ type: String, nullable: true })
  moderationReason?: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  moderatedAt?: Date | null;

  @ApiProperty({ type: String, nullable: true })
  basePrice: string | null;

  @ApiProperty()
  fastDelivery: boolean;

  @ApiProperty()
  freeShipping: boolean;

  @ApiProperty()
  avgRating: number;

  @ApiProperty()
  reviewCount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class ProductResponseDto extends ProductBaseResponseDto {
  @ApiProperty({ type: [ProductVariantResponseDto] })
  variants: ProductVariantResponseDto[];

  @ApiProperty({ type: [ProductImageResponseDto] })
  images: ProductImageResponseDto[];

  @ApiPropertyOptional({ type: ProductCategorySummaryDto })
  category?: ProductCategorySummaryDto;

  @ApiPropertyOptional({ type: ProductVendorSummaryDto })
  vendor?: ProductVendorSummaryDto;
}
