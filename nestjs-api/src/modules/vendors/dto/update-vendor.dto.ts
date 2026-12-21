import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
  IsNumber,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsSafeMediaUrl } from '../../../common/validators/safe-url.validator';

export class UpdateVendorDto {
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(100)
  name?: string;

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string | null;

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(0)
  flatShippingFee?: number;

  @ValidateIf(
    (_, value: unknown) =>
      value !== null && value !== undefined && value !== '',
  )
  @IsString()
  @IsSafeMediaUrl()
  @IsOptional()
  logoUrl?: string | null;

  @ValidateIf(
    (_, value: unknown) =>
      value !== null && value !== undefined && value !== '',
  )
  @IsString()
  @IsSafeMediaUrl()
  @IsOptional()
  bannerUrl?: string | null;
}
