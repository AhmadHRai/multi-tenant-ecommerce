import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import {
  AdjustStockDto,
  AdjustStockResponseDto,
  InventoryLevelResponseDto,
  InventoryLevelsQueryDto,
  StockMovementResponseDto,
  StockMovementsQueryDto,
} from './dto/inventory.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { Idempotent } from '../../common/idempotency/idempotency.decorator';
import {
  CurrentUser,
  CurrentVendor,
} from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Inventory')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('levels')
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(InventoryLevelResponseDto)
  getInventoryLevels(
    @CurrentVendor() vendorId: string,
    @Query() query: InventoryLevelsQueryDto,
  ) {
    return this.inventoryService.getInventoryLevels(vendorId, query);
  }

  @Post('adjust')
  @RequireVendorPermissions('inventory:write')
  @Idempotent()
  @ApiCreatedResponse({ type: AdjustStockResponseDto })
  adjustStock(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdjustStockDto,
  ) {
    return this.inventoryService.adjustStock(vendorId, user.id, dto);
  }

  @Get('movements')
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(StockMovementResponseDto)
  getMovementsLedger(
    @CurrentVendor() vendorId: string,
    @Query() query: StockMovementsQueryDto,
  ) {
    return this.inventoryService.getMovementsLedger(vendorId, query);
  }

  @Get('movements/:variantId')
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(StockMovementResponseDto)
  getStockMovements(
    @CurrentVendor() vendorId: string,
    @Param('variantId') variantId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.inventoryService.getStockMovements(vendorId, variantId, query);
  }
}
