import {
  IsString,
  IsOptional,
  Matches,
  MinLength,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdateCategoryDto {
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsString()
  @IsOptional()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  slug?: string;

  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @IsString()
  @IsOptional()
  parentId?: string | null;
}
