import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { OrderBaseResponseDto } from '../../orders/dto/order.dto';
import { PaymentIntentResponseDto } from '../../payments/dto/payment.dto';

export class PlaceOrderDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  addressId: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  couponCodes?: string[];

  @ApiPropertyOptional({
    enum: PaymentMethod,
    default: PaymentMethod.cod,
    description: 'Payment method: cod (Cash on Delivery) or mock (dev-only)',
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;
}

export class CheckoutResponseDto {
  @ApiProperty()
  checkoutSessionId: string;

  @ApiProperty({ type: PaymentIntentResponseDto })
  paymentIntent: PaymentIntentResponseDto;

  @ApiProperty({ type: [OrderBaseResponseDto] })
  orders: OrderBaseResponseDto[];
}
