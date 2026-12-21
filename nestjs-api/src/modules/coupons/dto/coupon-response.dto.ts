import { ApiProperty } from '@nestjs/swagger';
import { CouponType } from '@prisma/client';

export class CouponResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  code: string;

  @ApiProperty({ enum: CouponType })
  type: CouponType;

  @ApiProperty({ type: String, example: '15.00' })
  value: string;

  @ApiProperty({ type: String, nullable: true })
  minSubtotal: string | null;

  @ApiProperty({ type: Date, nullable: true })
  startsAt: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  expiresAt: Date | null;

  @ApiProperty({ type: Number, nullable: true })
  maxUses: number | null;

  @ApiProperty()
  usesCount: number;

  @ApiProperty()
  isActive: boolean;
}
