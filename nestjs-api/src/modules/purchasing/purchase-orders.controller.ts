import {
  Body,
  Controller,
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
  CreatePurchaseOrderDto,
  PurchaseOrderResponseDto,
  PurchaseOrdersQueryDto,
  ReceivePurchaseOrderDto,
  UpdatePurchaseOrderDto,
} from './dto/purchasing.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { Idempotent } from '../../common/idempotency/idempotency.decorator';
import {
  CurrentUser,
  CurrentVendor,
} from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Purchase Orders')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/purchase-orders')
export class PurchaseOrdersController {
  constructor(private readonly purchasingService: PurchasingService) {}

  @Get()
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(PurchaseOrderResponseDto)
  listPurchaseOrders(
    @CurrentVendor() vendorId: string,
    @Query() query: PurchaseOrdersQueryDto,
  ) {
    return this.purchasingService.listPurchaseOrders(vendorId, query);
  }

  @Get(':id')
  @RequireVendorPermissions('inventory:read')
  @ApiOkResponse({ type: PurchaseOrderResponseDto })
  getPurchaseOrder(@CurrentVendor() vendorId: string, @Param('id') id: string) {
    return this.purchasingService.getPurchaseOrder(vendorId, id);
  }

  @Post()
  @RequireVendorPermissions('purchase_orders:write')
  @ApiCreatedResponse({ type: PurchaseOrderResponseDto })
  createPurchaseOrder(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePurchaseOrderDto,
  ) {
    return this.purchasingService.createPurchaseOrder(vendorId, user.id, dto);
  }

  @Patch(':id')
  @RequireVendorPermissions('purchase_orders:write')
  @ApiOkResponse({ type: PurchaseOrderResponseDto })
  updatePurchaseOrder(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePurchaseOrderDto,
  ) {
    return this.purchasingService.updatePurchaseOrder(
      vendorId,
      id,
      user.id,
      dto,
    );
  }

  @Post(':id/order')
  @RequireVendorPermissions('purchase_orders:write')
  @ApiCreatedResponse({ type: PurchaseOrderResponseDto })
  markOrdered(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchasingService.markOrdered(vendorId, id, user.id);
  }

  @Post(':id/receive')
  @RequireVendorPermissions('purchase_orders:write')
  @Idempotent()
  @ApiCreatedResponse({ type: PurchaseOrderResponseDto })
  receivePurchaseOrder(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReceivePurchaseOrderDto,
  ) {
    return this.purchasingService.receivePurchaseOrder(
      vendorId,
      id,
      user.id,
      dto,
    );
  }

  @Post(':id/cancel')
  @RequireVendorPermissions('purchase_orders:write')
  @ApiCreatedResponse({ type: PurchaseOrderResponseDto })
  cancelPurchaseOrder(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchasingService.cancelPurchaseOrder(vendorId, id, user.id);
  }
}
