import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import {
  OrderBaseResponseDto,
  OrderShipmentDto,
} from '../../orders/dto/order.dto';

export class CustomersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;
}

export class VendorCustomerDto {
  @ApiProperty()
  userId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  orderCount: number;

  @ApiProperty()
  totalSpent: number;

  @ApiProperty()
  lastOrderAt: string;
}

export class CustomerOrderProductDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;
}

export class CustomerOrderVariantDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ type: CustomerOrderProductDto })
  product: CustomerOrderProductDto;
}

export class CustomerOrderItemDto {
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

  @ApiProperty({ type: CustomerOrderVariantDto })
  variant: CustomerOrderVariantDto;
}

export class CustomerOrderDto extends OrderBaseResponseDto {
  @ApiProperty({ type: [CustomerOrderItemDto] })
  items: CustomerOrderItemDto[];

  @ApiProperty({ type: [OrderShipmentDto] })
  shipments: OrderShipmentDto[];
}
