import {
  IsIn,
  IsString,
  IsOptional,
  ValidateNested,
  ValidateIf,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsSafeCssColor } from '../../../common/validators/safe-url.validator';
import { VALID_THEME_NAMES } from '../types/section-configs';

class AnnouncementBarDto {
  @IsBoolean() enabled: boolean;
  @IsString() @MaxLength(120) text: string;
  @IsString() @IsSafeCssColor() backgroundColor: string;
  @IsString() @IsSafeCssColor() textColor: string;
}

export class UpdateVendorThemeDto {
  @IsIn(VALID_THEME_NAMES)
  themeName: string;

  @IsIn(['light', 'dark', 'system'])
  mode: 'light' | 'dark' | 'system';

  @IsOptional()
  @ValidateIf((_, value: unknown) => value !== null && value !== undefined)
  @ValidateNested()
  @Type(() => AnnouncementBarDto)
  announcementBar?: AnnouncementBarDto | null;
}
