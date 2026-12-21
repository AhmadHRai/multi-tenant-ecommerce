import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ProductStatus,
  StockMovementReason,
  StockMovementReferenceType,
  StockTransferStatus,
} from '@prisma/client';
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

export class CreateWarehouseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  code: string;

  @IsObject()
  @IsOptional()
  address?: Record<string, string>;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateWarehouseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  name?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  @IsOptional()
  code?: string;

  @IsObject()
  @IsOptional()
  address?: Record<string, string> | null;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class InventoryLevelsQueryDto extends PaginationQueryDto {
  @IsString()
  @IsOptional()
  warehouseId?: string;

  @Transform(({ value }) => toOptionalBoolean(value))
  @IsBoolean()
  @IsOptional()
  lowStockOnly?: boolean;

  @IsString()
  @IsOptional()
  search?: string;
}

export class AdjustStockDto {
  @IsString()
  @IsNotEmpty()
  variantId: string;

  @IsString()
  @IsOptional()
  warehouseId?: string;

  @IsInt()
  @IsOptional()
  delta?: number;

  @IsInt()
  @IsOptional()
  change?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  cycleCountTarget?: number;

  @IsEnum(StockMovementReason)
  @IsOptional()
  reason?: StockMovementReason;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  reorderPoint?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  reorderQty?: number;
}

export class StockMovementsQueryDto extends PaginationQueryDto {
  @IsString()
  @IsOptional()
  warehouseId?: string;

  @IsString()
  @IsOptional()
  variantId?: string;

  @IsEnum(StockMovementReason)
  @IsOptional()
  reason?: StockMovementReason;

  @IsDateString()
  @IsOptional()
  from?: string;

  @IsDateString()
  @IsOptional()
  to?: string;
}

export class CreateStockTransferItemDto {
  @IsString()
  @IsNotEmpty()
  variantId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateStockTransferDto {
  @IsString()
  @IsNotEmpty()
  fromWarehouseId: string;

  @IsString()
  @IsNotEmpty()
  toWarehouseId: string;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateStockTransferItemDto)
  items: CreateStockTransferItemDto[];
}

export class StockTransfersQueryDto extends PaginationQueryDto {
  @IsEnum(StockTransferStatus)
  @IsOptional()
  status?: StockTransferStatus;
}

export class WarehouseCountDto {
  @ApiProperty()
  inventoryLevels: number;
}

export class WarehouseResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  address: Record<string, unknown> | null;

  @ApiProperty()
  isDefault: boolean;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ type: WarehouseCountDto })
  _count?: WarehouseCountDto;
}

export class StockTransferWarehouseSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;
}

export class StockTransferUserSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class StockTransferProductSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;
}

export class StockTransferVariantSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  sku: string;

  @ApiPropertyOptional({ type: StockTransferProductSummaryDto })
  product?: StockTransferProductSummaryDto;
}

export class StockTransferItemResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  stockTransferId: string;

  @ApiProperty()
  variantId: string;

  @ApiProperty()
  quantity: number;

  @ApiPropertyOptional({ type: StockTransferVariantSummaryDto })
  variant?: StockTransferVariantSummaryDto;
}

export class StockTransferResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  fromWarehouseId: string;

  @ApiProperty()
  toWarehouseId: string;

  @ApiProperty({ enum: StockTransferStatus })
  status: StockTransferStatus;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty()
  createdById: string;

  @ApiProperty({ type: Date, nullable: true })
  dispatchedAt: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  completedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ type: StockTransferWarehouseSummaryDto })
  fromWarehouse?: StockTransferWarehouseSummaryDto;

  @ApiPropertyOptional({ type: StockTransferWarehouseSummaryDto })
  toWarehouse?: StockTransferWarehouseSummaryDto;

  @ApiPropertyOptional({ type: StockTransferUserSummaryDto })
  createdBy?: StockTransferUserSummaryDto;

  @ApiPropertyOptional({ type: [StockTransferItemResponseDto] })
  items?: StockTransferItemResponseDto[];
}

export class DeleteWarehouseResponseDto {
  @ApiProperty({ example: true })
  deleted: boolean;

  @ApiProperty()
  id: string;
}

export class InventoryLevelWarehouseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  isActive: boolean;
}

export class InventoryLevelProductDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: ProductStatus })
  status: ProductStatus;
}

export class InventoryLevelVariantDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ type: String, nullable: true })
  barcode: string | null;

  @ApiProperty({ type: String, example: '29.99' })
  price: string;

  @ApiProperty({ type: String, example: '12.00' })
  costPrice: string;

  @ApiProperty({ type: InventoryLevelProductDto })
  product: InventoryLevelProductDto;
}

export class InventoryLevelResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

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

  @ApiProperty()
  valuation: number;

  @ApiProperty()
  isLowStock: boolean;

  @ApiProperty({ type: InventoryLevelWarehouseDto })
  warehouse: InventoryLevelWarehouseDto;

  @ApiProperty({ type: InventoryLevelVariantDto })
  variant: InventoryLevelVariantDto;
}

export class AdjustStockResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty()
  movementId: string;

  @ApiProperty()
  warehouseId: string;

  @ApiProperty()
  onHand: number;

  @ApiProperty()
  reserved: number;

  @ApiProperty()
  available: number;

  @ApiProperty()
  delta: number;

  @ApiProperty()
  totalAvailable: number;
}

export class StockMovementResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  variantId: string;

  @ApiProperty()
  warehouseId: string;

  @ApiProperty({ type: String, nullable: true })
  actorId: string | null;

  @ApiProperty()
  changeOnHand: number;

  @ApiProperty()
  changeReserved: number;

  @ApiProperty()
  balanceAfter: number;

  @ApiProperty({ type: String, nullable: true, example: '12.00' })
  unitCost: string | null;

  @ApiProperty({ enum: StockMovementReason })
  reason: StockMovementReason;

  @ApiProperty({ enum: StockMovementReferenceType })
  referenceType: StockMovementReferenceType;

  @ApiProperty({ type: String, nullable: true })
  referenceId: string | null;

  @ApiProperty({ type: String, nullable: true })
  note: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ type: StockTransferWarehouseSummaryDto })
  warehouse: StockTransferWarehouseSummaryDto;

  @ApiPropertyOptional({ type: StockTransferVariantSummaryDto })
  variant?: StockTransferVariantSummaryDto;

  @ApiProperty({ type: StockTransferUserSummaryDto, nullable: true })
  actor: StockTransferUserSummaryDto | null;
}
