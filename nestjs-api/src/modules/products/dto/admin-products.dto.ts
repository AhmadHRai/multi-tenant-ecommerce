import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductStatus, VendorStatus } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import {
  ProductBaseResponseDto,
  ProductCategorySummaryDto,
  ProductImageResponseDto,
  ProductVariantResponseDto,
} from './product-response.dto';

export const ADMIN_ASSIGNABLE_PRODUCT_STATUSES = [
  ProductStatus.published,
  ProductStatus.archived,
  ProductStatus.suspended,
] as const;

export class AdminProductsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search by product title, description, vendor name, or SKU',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: ProductStatus })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  categoryId?: string;
}

export class AdminUpdateProductStatusDto {
  @ApiProperty({ enum: ADMIN_ASSIGNABLE_PRODUCT_STATUSES })
  @IsIn(ADMIN_ASSIGNABLE_PRODUCT_STATUSES)
  @IsNotEmpty()
  status: ProductStatus;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AdminProductModeratorDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class AdminProductVendorDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ enum: VendorStatus })
  status: VendorStatus;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl?: string | null;
}

export class AdminProductItemDto extends ProductBaseResponseDto {
  @ApiProperty({ type: [ProductVariantResponseDto] })
  variants: ProductVariantResponseDto[];

  @ApiProperty({ type: [ProductImageResponseDto] })
  images: ProductImageResponseDto[];

  @ApiProperty({ type: ProductCategorySummaryDto })
  category: ProductCategorySummaryDto;

  @ApiProperty({ type: AdminProductVendorDto })
  vendor: AdminProductVendorDto;

  @ApiPropertyOptional({ type: String, nullable: true })
  moderatedById?: string | null;

  @ApiPropertyOptional({ type: AdminProductModeratorDto, nullable: true })
  moderatedBy?: AdminProductModeratorDto | null;
}
