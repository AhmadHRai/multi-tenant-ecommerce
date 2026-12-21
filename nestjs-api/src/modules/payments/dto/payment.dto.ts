import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentIntentStatus, PaymentMethod } from '@prisma/client';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class PaymentIntentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  checkoutSessionId: string;

  @ApiProperty()
  provider: string;

  @ApiProperty({ enum: PaymentMethod })
  method: PaymentMethod;

  @ApiProperty({ enum: PaymentIntentStatus })
  status: PaymentIntentStatus;

  @ApiProperty({ type: String, example: '49.99' })
  amount: string;

  @ApiProperty({ example: 'USD' })
  currency: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  clientSecret?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  failureReason?: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  expiresAt?: Date | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  completedAt?: Date | null;

  @ApiProperty({ type: Date })
  createdAt: Date;
}

export class MockConfirmPaymentDto {
  @ApiProperty({ enum: ['succeeded', 'failed'], default: 'succeeded' })
  @IsIn(['succeeded', 'failed'])
  outcome: 'succeeded' | 'failed';

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  failureReason?: string;
}
