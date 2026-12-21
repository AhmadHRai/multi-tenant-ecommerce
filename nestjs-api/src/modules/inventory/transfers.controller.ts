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
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { StockTransfersService } from './stock-transfers.service';
import {
  CreateStockTransferDto,
  StockTransferResponseDto,
  StockTransfersQueryDto,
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

@ApiTags('Stock Transfers')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/transfers')
export class TransfersController {
  constructor(private readonly stockTransfersService: StockTransfersService) {}

  @Get()
  @RequireVendorPermissions('inventory:read')
  @ApiPaginatedResponse(StockTransferResponseDto)
  listTransfers(
    @CurrentVendor() vendorId: string,
    @Query() query: StockTransfersQueryDto,
  ) {
    return this.stockTransfersService.listTransfers(vendorId, query);
  }

  @Get(':id')
  @RequireVendorPermissions('inventory:read')
  @ApiOkResponse({ type: StockTransferResponseDto })
  getTransfer(@CurrentVendor() vendorId: string, @Param('id') id: string) {
    return this.stockTransfersService.getTransfer(vendorId, id);
  }

  @Post()
  @RequireVendorPermissions('transfers:write')
  @ApiCreatedResponse({ type: StockTransferResponseDto })
  createTransfer(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStockTransferDto,
  ) {
    return this.stockTransfersService.createTransfer(vendorId, user.id, dto);
  }

  @Post(':id/dispatch')
  @RequireVendorPermissions('transfers:write')
  @Idempotent()
  @ApiCreatedResponse({ type: StockTransferResponseDto })
  dispatchTransfer(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.stockTransfersService.dispatchTransfer(vendorId, id, user.id);
  }

  @Post(':id/complete')
  @RequireVendorPermissions('transfers:write')
  @Idempotent()
  @ApiCreatedResponse({ type: StockTransferResponseDto })
  completeTransfer(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.stockTransfersService.completeTransfer(vendorId, id, user.id);
  }

  @Post(':id/cancel')
  @RequireVendorPermissions('transfers:write')
  @ApiCreatedResponse({ type: StockTransferResponseDto })
  cancelTransfer(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.stockTransfersService.cancelTransfer(vendorId, id, user.id);
  }
}
