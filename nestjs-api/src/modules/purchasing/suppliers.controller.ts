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
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { PurchasingService } from './purchasing.service';
import {
  CreateSupplierDto,
  DeleteSupplierResponseDto,
  SupplierResponseDto,
  SuppliersQueryDto,
  UpdateSupplierDto,
} from './dto/purchasing.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import {
  CurrentUser,
  CurrentVendor,
} from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Suppliers')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/suppliers')
export class SuppliersController {
  constructor(private readonly purchasingService: PurchasingService) {}

  @Get()
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(SupplierResponseDto)
  listSuppliers(
    @CurrentVendor() vendorId: string,
    @Query() query: SuppliersQueryDto,
  ) {
    return this.purchasingService.listSuppliers(vendorId, query);
  }

  @Post()
  @RequireVendorPermissions('suppliers:write')
  @ApiCreatedResponse({ type: SupplierResponseDto })
  createSupplier(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSupplierDto,
  ) {
    return this.purchasingService.createSupplier(vendorId, user.id, dto);
  }

  @Patch(':supplierId')
  @RequireVendorPermissions('suppliers:write')
  @ApiOkResponse({ type: SupplierResponseDto })
  updateSupplier(
    @CurrentVendor() vendorId: string,
    @Param('supplierId') supplierId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.purchasingService.updateSupplier(
      vendorId,
      supplierId,
      user.id,
      dto,
    );
  }

  @Delete(':supplierId')
  @RequireVendorPermissions('suppliers:write')
  @ApiOkResponse({ type: DeleteSupplierResponseDto })
  deleteSupplier(
    @CurrentVendor() vendorId: string,
    @Param('supplierId') supplierId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchasingService.deleteSupplier(vendorId, supplierId, user.id);
  }
}
