import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches } from 'class-validator';

export class AppConfigQueryDto {
  @ApiPropertyOptional({ enum: ['ios', 'android'], default: 'ios' })
  @IsOptional()
  @IsIn(['ios', 'android'])
  platform?: 'ios' | 'android';

  @ApiPropertyOptional({ example: '1.0.0' })
  @IsOptional()
  @IsString()
  @Matches(/^v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/, {
    message: 'currentVersion must be a valid semantic version (e.g. 1.2.3)',
  })
  currentVersion?: string;
}

export class AppFeatureFlagsDto {
  @ApiProperty()
  pushNotifications: boolean;

  @ApiProperty()
  guestCart: boolean;

  @ApiProperty()
  orderCancellation: boolean;

  @ApiProperty({
    description:
      'True only in non-production environments when ALLOW_MOCK_PAYMENTS=true',
  })
  mockPaymentsEnabled: boolean;
}

export class AppConfigResponseDto {
  @ApiProperty({ enum: ['ios', 'android'] })
  platform: 'ios' | 'android';

  @ApiProperty({ example: '1.0.0' })
  minSupportedVersion: string;

  @ApiProperty({ example: '1.0.0' })
  latestVersion: string;

  @ApiProperty()
  forceUpdate: boolean;

  @ApiProperty()
  maintenanceMode: boolean;

  @ApiProperty({ type: String, nullable: true })
  maintenanceMessage: string | null;

  @ApiProperty({ type: AppFeatureFlagsDto })
  featureFlags: AppFeatureFlagsDto;
}
