import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class AnalyticsDateRangeQueryDto {
  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  from?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  to?: string;
}

export class SalesSeriesQueryDto extends AnalyticsDateRangeQueryDto {
  @ApiPropertyOptional({ enum: ['day', 'week', 'month'], default: 'day' })
  @IsIn(['day', 'week', 'month'])
  @IsOptional()
  granularity?: 'day' | 'week' | 'month' = 'day';
}

export class TopProductsQueryDto extends AnalyticsDateRangeQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  @IsOptional()
  limit?: number = 10;
}

export class ReorderQueueQueryDto extends PaginationQueryDto {}

export class VendorAnalyticsOverviewDto {
  @ApiProperty()
  gmv: number;

  @ApiProperty()
  netRevenue: number;

  @ApiProperty()
  cogs: number;

  @ApiProperty()
  grossProfit: number;

  @ApiProperty()
  grossMarginPct: number;

  @ApiProperty()
  orderCount: number;

  @ApiProperty()
  aov: number;

  @ApiProperty()
  lowStockCount: number;

  @ApiProperty()
  inventoryValuation: number;

  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } })
  ordersByStatus: Record<string, number>;
}

export class SalesSeriesPointDto {
  @ApiProperty()
  bucket: string;

  @ApiProperty()
  gmv: number;

  @ApiProperty()
  netRevenue: number;

  @ApiProperty()
  cogs: number;

  @ApiProperty()
  grossProfit: number;

  @ApiProperty()
  orderCount: number;
}

export class TopProductResponseDto {
  @ApiProperty()
  productId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  unitsSold: number;

  @ApiProperty()
  revenue: number;

  @ApiProperty()
  cogs: number;

  @ApiProperty()
  grossProfit: number;
}

export class ReorderQueueWarehouseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;
}

export class ReorderQueueProductDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;
}

export class ReorderQueueVariantDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ type: String, example: '12.00' })
  costPrice: string;

  @ApiProperty({ type: String, example: '29.99' })
  price: string;

  @ApiProperty({ type: ReorderQueueProductDto })
  product: ReorderQueueProductDto;
}

export class ReorderQueueItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  variantId: string;

  @ApiProperty()
  warehouseId: string;

  @ApiProperty()
  onHand: number;

  @ApiProperty()
  reserved: number;

  @ApiProperty()
  available: number;

  @ApiProperty()
  incoming: number;

  @ApiProperty()
  reorderPoint: number;

  @ApiProperty()
  reorderQty: number;

  @ApiProperty({ type: ReorderQueueWarehouseDto })
  warehouse: ReorderQueueWarehouseDto;

  @ApiProperty({ type: ReorderQueueVariantDto })
  variant: ReorderQueueVariantDto;
}

export class AdminVendorsByStatusDto {
  @ApiProperty()
  pending: number;

  @ApiProperty()
  active: number;

  @ApiProperty()
  suspended: number;

  @ApiProperty()
  deleted: number;
}

export class AdminUsersByRoleDto {
  @ApiProperty()
  buyer: number;

  @ApiProperty()
  platform_support: number;

  @ApiProperty()
  platform_ops: number;

  @ApiProperty()
  platform_admin: number;
}

export class AdminAnalyticsOverviewDto {
  @ApiProperty()
  totalGmv: number;

  @ApiProperty()
  totalOrders: number;

  @ApiProperty({ type: AdminVendorsByStatusDto })
  vendorsByStatus: AdminVendorsByStatusDto;

  @ApiProperty({ type: AdminUsersByRoleDto })
  usersByRole: AdminUsersByRoleDto;

  @ApiProperty()
  suspendedProductsCount: number;

  @ApiProperty()
  flaggedReviewsCount: number;
}
