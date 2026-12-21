import {
  IsEnum,
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { StoreSectionType } from '@prisma/client';
import { ValidateSectionConfig } from '../../../common/decorators/validate-section-config.decorator';

export class CreateStoreSectionDto {
  @IsEnum(StoreSectionType)
  type: StoreSectionType;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  title?: string;

  @IsBoolean()
  @IsOptional()
  isVisible?: boolean;

  @ValidateSectionConfig()
  config: Record<string, unknown>;
}
