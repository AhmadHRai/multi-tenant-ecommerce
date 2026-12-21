import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PurchaseOrderStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

function toOptionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (value.toLowerCase() === 'true' || value === '1') return true;
    if (value.toLowerCase() === 'false' || value === '0') return false;
  }
  return undefined;
}

export class SuppliersQueryDto extends PaginationQueryDto {
  @IsString()
  @IsOptional()
  search?: string;

  @Transform(({ value }) => toOptionalBoolean(value))
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class CreateSupplierDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name: string;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  contactName?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @MaxLength(40)
  @IsOptional()
  phone?: string;

  @IsString()
  @MaxLength(400)
  @IsOptional()
  address?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  leadTimeDays?: number;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  paymentTerms?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateSupplierDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  @IsOptional()
  name?: string;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  contactName?: string | null;

  @IsEmail()
  @IsOptional()
  email?: string | null;

  @IsString()
  @MaxLength(40)
  @IsOptional()
  phone?: string | null;

  @IsString()
  @MaxLength(400)
  @IsOptional()
  address?: string | null;

  @IsInt()
  @Min(0)
  @IsOptional()
  leadTimeDays?: number | null;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  paymentTerms?: string | null;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class PurchaseOrdersQueryDto extends PaginationQueryDto {
  @IsEnum(PurchaseOrderStatus)
  @IsOptional()
  status?: PurchaseOrderStatus;

  @IsString()
  @IsOptional()
  supplierId?: string;

  @IsString()
  @IsOptional()
  warehouseId?: string;

  @IsString()
  @IsOptional()
  search?: string;
}

export class PurchaseOrderItemInputDto {
  @IsString()
  @IsNotEmpty()
  variantId: string;

  @IsInt()
  @Min(1)
  quantityOrdered: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitCost: number;
}

export class CreatePurchaseOrderDto {
  @IsString()
  @IsNotEmpty()
  supplierId: string;

  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @IsString()
  @MaxLength(64)
  @IsOptional()
  poNumber?: string;

  @IsDateString()
  @IsOptional()
  expectedAt?: string;

  @IsString()
  @MaxLength(1000)
  @IsOptional()
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemInputDto)
  items: PurchaseOrderItemInputDto[];
}

export class UpdatePurchaseOrderDto {
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  supplierId?: string;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  warehouseId?: string;

  @IsDateString()
  @IsOptional()
  expectedAt?: string | null;

  @IsString()
  @MaxLength(1000)
  @IsOptional()
  notes?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemInputDto)
  @IsOptional()
  items?: PurchaseOrderItemInputDto[];
}

export class ReceivePurchaseOrderItemDto {
  @IsString()
  @IsOptional()
  purchaseOrderItemId?: string;

  @IsString()
  @IsOptional()
  variantId?: string;

  @IsInt()
  @Min(1)
  quantityReceived: number;
}

export class ReceivePurchaseOrderDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceivePurchaseOrderItemDto)
  @IsOptional()
  items?: ReceivePurchaseOrderItemDto[];

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}

export class PurchaseOrderSupplierSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  vendorId?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  contactName?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  phone?: string | null;
}

export class PurchaseOrderWarehouseSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;
}

export class PurchaseOrderUserSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class PurchaseOrderProductSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;
}

export class PurchaseOrderVariantSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  sku: string;

  @ApiPropertyOptional({ type: String, example: '12.00' })
  costPrice?: string;

  @ApiPropertyOptional({ type: String, example: '29.99' })
  price?: string;

  @ApiPropertyOptional()
  stock?: number;

  @ApiPropertyOptional({ type: PurchaseOrderProductSummaryDto })
  product?: PurchaseOrderProductSummaryDto;
}

export class PurchaseOrderItemResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  purchaseOrderId: string;

  @ApiProperty()
  variantId: string;

  @ApiProperty()
  quantityOrdered: number;

  @ApiProperty()
  quantityReceived: number;

  @ApiProperty({ type: String, example: '12.00' })
  unitCost: string;

  @ApiPropertyOptional({ type: PurchaseOrderVariantSummaryDto })
  variant?: PurchaseOrderVariantSummaryDto;
}

export class PurchaseOrderResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  supplierId: string;

  @ApiProperty()
  warehouseId: string;

  @ApiProperty()
  poNumber: string;

  @ApiProperty({ enum: PurchaseOrderStatus })
  status: PurchaseOrderStatus;

  @ApiProperty({ type: Date, nullable: true })
  expectedAt: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  receivedAt: Date | null;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty({ type: String, example: '120.00' })
  totalCost: string;

  @ApiProperty()
  createdById: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ type: PurchaseOrderSupplierSummaryDto })
  supplier?: PurchaseOrderSupplierSummaryDto;

  @ApiPropertyOptional({ type: PurchaseOrderWarehouseSummaryDto })
  warehouse?: PurchaseOrderWarehouseSummaryDto;

  @ApiPropertyOptional({ type: PurchaseOrderUserSummaryDto })
  createdBy?: PurchaseOrderUserSummaryDto;

  @ApiPropertyOptional({ type: [PurchaseOrderItemResponseDto] })
  items?: PurchaseOrderItemResponseDto[];
}

export class SupplierCountDto {
  @ApiProperty()
  purchaseOrders: number;
}

export class SupplierResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  contactName: string | null;

  @ApiProperty({ type: String, nullable: true })
  email: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone: string | null;

  @ApiProperty({ type: String, nullable: true })
  address: string | null;

  @ApiProperty({ type: Number, nullable: true })
  leadTimeDays: number | null;

  @ApiProperty({ type: String, nullable: true })
  paymentTerms: string | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ type: SupplierCountDto })
  _count?: SupplierCountDto;
}

export class DeleteSupplierResponseDto {
  @ApiProperty({ example: true })
  deleted: boolean;

  @ApiProperty()
  id: string;
}
