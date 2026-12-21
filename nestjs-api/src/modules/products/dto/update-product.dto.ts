import { OmitType, PartialType } from '@nestjs/swagger';
import {
  CreateProductDto,
  CreateProductVariantDto,
  CreateProductImageDto,
} from './create-product.dto';

export class UpdateProductDto extends PartialType(CreateProductDto) {}
export class UpdateProductVariantDto extends PartialType(
  OmitType(CreateProductVariantDto, ['stock'] as const),
) {}
export class UpdateProductImageDto extends PartialType(CreateProductImageDto) {}
