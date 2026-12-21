import { IsOptional, IsUrl, Matches, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

function emptyStringToUndefined({ value }: { value: unknown }): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

export class UpdateSocialLinksDto {
  @IsOptional()
  @Transform(emptyStringToUndefined)
  @ValidateIf((_o, v) => typeof v === 'string' && v.trim().length > 0)
  @IsUrl()
  @Matches(/^https:\/\/(www\.)?instagram\.com\/.+$/i, {
    message:
      'Must be a valid Instagram URL (e.g. https://instagram.com/yourhandle)',
  })
  instagram?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @ValidateIf((_o, v) => typeof v === 'string' && v.trim().length > 0)
  @IsUrl()
  @Matches(/^https:\/\/(www\.)?(twitter|x)\.com\/.+$/i, {
    message: 'Must be a valid Twitter/X URL (e.g. https://x.com/yourhandle)',
  })
  twitter?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @ValidateIf((_o, v) => typeof v === 'string' && v.trim().length > 0)
  @IsUrl()
  @Matches(/^https:\/\/(www\.)?facebook\.com\/.+$/i, {
    message:
      'Must be a valid Facebook URL (e.g. https://facebook.com/yourpage)',
  })
  facebook?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @ValidateIf((_o, v) => typeof v === 'string' && v.trim().length > 0)
  @IsUrl()
  @Matches(/^https:\/\/(www\.)?tiktok\.com\/@.+$/i, {
    message: 'Must be a valid TikTok URL (e.g. https://tiktok.com/@yourhandle)',
  })
  tiktok?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @ValidateIf((_o, v) => typeof v === 'string' && v.trim().length > 0)
  @IsUrl()
  @Matches(/^https:\/\/(www\.)?youtube\.com\/.+$/i, {
    message:
      'Must be a valid YouTube URL (e.g. https://youtube.com/@yourchannel)',
  })
  youtube?: string;
}
