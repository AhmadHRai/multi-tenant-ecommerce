import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsInt,
  IsBoolean,
  IsObject,
  IsUUID,
  ValidateIf,
  ValidateNested,
  Min,
  IsIn,
} from 'class-validator';
import { ProductStatus } from '@prisma/client';
import { IsSafeMediaUrl } from '../../../common/validators/safe-url.validator';

export const VENDOR_ASSIGNABLE_PRODUCT_STATUSES = [
  ProductStatus.draft,
  ProductStatus.published,
  ProductStatus.archived,
] as const;

export class CreateProductImageDto {
  @IsUUID()
  @IsOptional()
  id?: string;

  @IsString()
  @IsNotEmpty()
  @IsSafeMediaUrl()
  url: string;

  @IsNumber()
  @IsOptional()
  order?: number;

  @IsString()
  @IsOptional()
  variantSku?: string; // Used to link image to a variant when creating the product in one go
}

export class CreateProductVariantDto {
  @IsUUID()
  @IsOptional()
  id?: string;

  @IsString()
  @IsNotEmpty()
  sku: string;

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsString()
  @IsOptional()
  barcode?: string | null;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  compareAtPrice?: number | null;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  costPrice?: number;

  @IsBoolean()
  @IsOptional()
  trackInventory?: boolean;

  @IsInt()
  @Min(0)
  @IsOptional()
  stock?: number;

  @IsObject()
  @IsOptional()
  attributes?: Record<string, unknown>;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;
}

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  categoryId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsString()
  @IsOptional()
  specifications?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  basePrice?: number;

  @ApiPropertyOptional({ enum: VENDOR_ASSIGNABLE_PRODUCT_STATUSES })
  @IsIn(VENDOR_ASSIGNABLE_PRODUCT_STATUSES)
  @IsOptional()
  status?: ProductStatus;

  @IsBoolean()
  @IsOptional()
  fastDelivery?: boolean;

  @IsBoolean()
  @IsOptional()
  freeShipping?: boolean;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variants?: CreateProductVariantDto[];

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateProductImageDto)
  images?: CreateProductImageDto[];
}
