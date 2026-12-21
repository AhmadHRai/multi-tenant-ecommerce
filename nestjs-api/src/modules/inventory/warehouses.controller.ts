import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { WarehousesService } from './warehouses.service';
import {
  CreateWarehouseDto,
  DeleteWarehouseResponseDto,
  UpdateWarehouseDto,
  WarehouseResponseDto,
} from './dto/inventory.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import {
  CurrentUser,
  CurrentVendor,
} from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Warehouses')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/warehouses')
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Get()
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(WarehouseResponseDto)
  listWarehouses(
    @CurrentVendor() vendorId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.warehousesService.listWarehouses(vendorId, query);
  }

  @Post()
  @RequireVendorPermissions('warehouses:write')
  @ApiCreatedResponse({ type: WarehouseResponseDto })
  createWarehouse(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWarehouseDto,
  ) {
    return this.warehousesService.createWarehouse(vendorId, user.id, dto);
  }

  @Patch(':warehouseId')
  @RequireVendorPermissions('warehouses:write')
  @ApiOkResponse({ type: WarehouseResponseDto })
  updateWarehouse(
    @CurrentVendor() vendorId: string,
    @Param('warehouseId') warehouseId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateWarehouseDto,
  ) {
    return this.warehousesService.updateWarehouse(
      vendorId,
      warehouseId,
      user.id,
      dto,
    );
  }

  @Delete(':warehouseId')
  @RequireVendorPermissions('warehouses:write')
  @ApiOkResponse({ type: DeleteWarehouseResponseDto })
  deleteWarehouse(
    @CurrentVendor() vendorId: string,
    @Param('warehouseId') warehouseId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warehousesService.deleteWarehouse(
      vendorId,
      warehouseId,
      user.id,
    );
  }
}
