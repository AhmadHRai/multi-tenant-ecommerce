import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, PaymentStatus, ShipmentActorType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsSafeHttpUrl } from '../../../common/validators/safe-url.validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class BuyerOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by checkout session ID' })
  @IsOptional()
  @IsString()
  checkoutSessionId?: string;

  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

export class VendorOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  restock?: boolean;
}

export class CancelOrderDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CreateShipmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  warehouseId?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  carrier: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  trackingNumber: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsSafeHttpUrl()
  trackingUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateShipmentEventDto {
  @ApiProperty({ example: 'in_transit' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  status: string;

  @ApiProperty({ example: 'Arrived at regional hub' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ example: 'Chicago, IL' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @ApiPropertyOptional({
    enum: ShipmentActorType,
    default: ShipmentActorType.vendor,
  })
  @IsOptional()
  @IsEnum(ShipmentActorType)
  actorType?: ShipmentActorType;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  occurredAt?: Date;
}

export class ShipmentEventDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  shipmentId: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: String, nullable: true })
  location: string | null;

  @ApiProperty({ enum: ShipmentActorType })
  actorType: ShipmentActorType;

  @ApiProperty()
  occurredAt: Date;
}

export class TrackingShipmentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  carrier: string;

  @ApiProperty()
  trackingNumber: string;

  @ApiProperty({ type: String, nullable: true })
  trackingUrl: string | null;

  @ApiProperty()
  shippedAt: Date;

  @ApiProperty({ type: Date, nullable: true })
  deliveredAt: Date | null;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty({ type: [ShipmentEventDto] })
  events: ShipmentEventDto[];
}

export class TrackingStatusHistoryDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus;

  @ApiProperty()
  changedAt: Date;
}

export class OrderTrackingResponseDto {
  @ApiProperty()
  orderId: string;

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus;

  @ApiProperty({ enum: PaymentStatus })
  paymentStatus: PaymentStatus;

  @ApiProperty({ type: [TrackingStatusHistoryDto] })
  statusHistory: TrackingStatusHistoryDto[];

  @ApiProperty({ type: [TrackingShipmentDto] })
  shipments: TrackingShipmentDto[];
}

export class OrderVendorSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;
}

export class OrderUserSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class OrderImageSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty({ type: String, nullable: true })
  variantId: string | null;

  @ApiProperty()
  url: string;

  @ApiProperty()
  order: number;
}

export class OrderProductSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: [OrderImageSummaryDto] })
  images: OrderImageSummaryDto[];
}

export class OrderVariantSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ type: String, example: '29.99' })
  price: string;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  attributes: Record<string, unknown> | null;

  @ApiProperty({ type: [OrderImageSummaryDto] })
  images: OrderImageSummaryDto[];

  @ApiProperty({ type: OrderProductSummaryDto })
  product: OrderProductSummaryDto;
}

export class OrderItemReviewDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  rating: number;

  @ApiProperty({ type: String, nullable: true })
  title: string | null;

  @ApiProperty({ type: String, nullable: true })
  body: string | null;
}

export class OrderItemResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  orderId: string;

  @ApiProperty()
  productVariantId: string;

  @ApiProperty({ type: String, nullable: true })
  warehouseId: string | null;

  @ApiProperty()
  quantity: number;

  @ApiProperty({ type: String, example: '29.99' })
  unitPriceAtPurchase: string;

  @ApiProperty({ type: String, example: '12.00' })
  unitCostAtPurchase: string;

  @ApiPropertyOptional({ type: OrderVariantSummaryDto })
  variant?: OrderVariantSummaryDto;

  @ApiPropertyOptional({ type: OrderItemReviewDto, nullable: true })
  review?: OrderItemReviewDto | null;
}

export class OrderWarehouseSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;
}

export class OrderShipmentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  orderId: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty({ type: String, nullable: true })
  warehouseId: string | null;

  @ApiProperty()
  carrier: string;

  @ApiProperty()
  trackingNumber: string;

  @ApiProperty({ type: String, nullable: true })
  trackingUrl: string | null;

  @ApiProperty()
  shippedAt: Date;

  @ApiProperty({ type: Date, nullable: true })
  deliveredAt: Date | null;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ type: OrderWarehouseSummaryDto, nullable: true })
  warehouse?: OrderWarehouseSummaryDto | null;

  @ApiPropertyOptional({ type: [ShipmentEventDto] })
  events?: ShipmentEventDto[];
}

export class OrderBaseResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  checkoutSessionId: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ type: String, nullable: true })
  couponId: string | null;

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus;

  @ApiProperty({ enum: PaymentStatus })
  paymentStatus: PaymentStatus;

  @ApiProperty({ type: String, example: '59.98' })
  subtotal: string;

  @ApiProperty({ type: String, example: '5.00' })
  shippingFee: string;

  @ApiProperty({ type: String, example: '0.00' })
  discountAmount: string;

  @ApiProperty({ type: String, example: '64.98' })
  total: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  shippingAddressSnapshot: Record<string, unknown>;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class CreateShipmentResponseDto {
  @ApiProperty({ type: OrderBaseResponseDto })
  order: OrderBaseResponseDto;

  @ApiProperty({ type: OrderShipmentDto })
  shipment: OrderShipmentDto;
}

export class OrderResponseDto extends OrderBaseResponseDto {
  @ApiPropertyOptional({ type: OrderVendorSummaryDto })
  vendor?: OrderVendorSummaryDto;

  @ApiPropertyOptional({ type: OrderUserSummaryDto })
  user?: OrderUserSummaryDto;

  @ApiProperty({ type: [OrderShipmentDto] })
  shipments: OrderShipmentDto[];

  @ApiProperty({ type: [OrderItemResponseDto] })
  items: OrderItemResponseDto[];

  @ApiPropertyOptional({ type: [TrackingStatusHistoryDto] })
  statusHistory?: TrackingStatusHistoryDto[];
}
