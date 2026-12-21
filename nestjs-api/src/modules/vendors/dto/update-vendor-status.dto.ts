import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VendorStatus } from '@prisma/client';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const ASSIGNABLE_VENDOR_STATUSES = [
  VendorStatus.pending,
  VendorStatus.active,
  VendorStatus.suspended,
] as const;

export class UpdateVendorStatusDto {
  @ApiProperty({ enum: ASSIGNABLE_VENDOR_STATUSES })
  @IsIn(ASSIGNABLE_VENDOR_STATUSES)
  @IsNotEmpty()
  status: VendorStatus;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
