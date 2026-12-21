import { Controller, Post, Body, Param, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, Min } from 'class-validator';
import {
  ApiCreatedResponse,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { CouponsService } from './coupons.service';
import { ApplyCouponDto } from './dto/apply-coupon.dto';
import { CouponResponseDto } from './dto/coupon-response.dto';

export class ApplyCouponQueryDto {
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  subtotal?: number;
}

@ApiTags('Coupons')
@Controller('coupons')
export class PublicCouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Post('apply/:vendorId')
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @ApiCreatedResponse({ type: CouponResponseDto })
  apply(
    @Param('vendorId') vendorId: string,
    @Body() applyCouponDto: ApplyCouponDto,
    @Query() query: ApplyCouponQueryDto,
  ) {
    const subtotal = query.subtotal ?? 0;
    return this.couponsService.validateCoupon(
      vendorId,
      applyCouponDto.code,
      subtotal,
    );
  }
}
