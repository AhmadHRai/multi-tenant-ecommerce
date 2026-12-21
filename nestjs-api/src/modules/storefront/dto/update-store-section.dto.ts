import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  IsEnum,
} from 'class-validator';
import { ValidateSectionConfig } from '../../../common/decorators/validate-section-config.decorator';
import { StoreSectionType } from '@prisma/client';

export class UpdateStoreSectionDto {
  @IsString()
  @IsOptional()
  @MaxLength(120)
  title?: string;

  @IsBoolean()
  @IsOptional()
  isVisible?: boolean;

  @IsOptional()
  @ValidateSectionConfig()
  config?: Record<string, unknown>;

  @IsOptional()
  @IsEnum(StoreSectionType)
  type?: StoreSectionType;
}
