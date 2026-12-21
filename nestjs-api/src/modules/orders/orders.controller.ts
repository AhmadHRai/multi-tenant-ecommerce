import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  CurrentVendor,
  CurrentVendorContext,
} from '../../common/decorators/current-user.decorator';
import type {
  AuthenticatedUser,
  VendorContext,
} from '../../common/decorators/current-user.decorator';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { Idempotent } from '../../common/idempotency/idempotency.decorator';
import {
  BuyerOrdersQueryDto,
  CancelOrderDto,
  CreateShipmentDto,
  CreateShipmentEventDto,
  CreateShipmentResponseDto,
  OrderBaseResponseDto,
  OrderResponseDto,
  OrderTrackingResponseDto,
  ShipmentEventDto,
  UpdateOrderStatusDto,
  VendorOrdersQueryDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders & Fulfillment')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ────────────────────────────────────────────────────────────────────────────
  // BUYER ROUTES
  // ────────────────────────────────────────────────────────────────────────────

  @Get('orders')
  @ApiPaginatedResponse(OrderResponseDto)
  buyerOrderHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BuyerOrdersQueryDto,
  ) {
    return this.ordersService.buyerOrderHistory(user.id, query);
  }

  @Get('orders/:id')
  @ApiOkResponse({ type: OrderResponseDto })
  buyerOrderDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.ordersService.buyerOrderDetail(user.id, id);
  }

  @Get('orders/:id/tracking')
  @ApiOperation({
    summary: 'Get order status timeline and shipment tracking events',
  })
  @ApiOkResponse({ type: OrderTrackingResponseDto })
  orderTracking(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.ordersService.getOrderTracking(user.id, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('orders/:id/cancel')
  @Idempotent()
  @ApiOperation({ summary: 'Cancel an unshipped pending or confirmed order' })
  @ApiOkResponse({ type: OrderBaseResponseDto })
  cancelOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.ordersService.cancelBuyerOrder(user.id, id, dto?.reason);
  }

  @Post('orders/:id/return')
  @Idempotent()
  @ApiCreatedResponse({ type: OrderBaseResponseDto })
  requestReturn(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.ordersService.requestReturn(user.id, id);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // VENDOR ROUTES
  // ────────────────────────────────────────────────────────────────────────────

  @UseGuards(VendorPermissionGuard)
  @RequireVendorPermissions('orders:read')
  @Get('vendors/:vendorId/orders')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @ApiPaginatedResponse(OrderResponseDto)
  vendorOrderList(
    @CurrentVendor() vendorId: string,
    @Query() query: VendorOrdersQueryDto,
  ) {
    return this.ordersService.vendorOrderList(vendorId, query);
  }

  @UseGuards(VendorPermissionGuard)
  @RequireVendorPermissions('orders:read')
  @Get('vendors/:vendorId/orders/:id')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @ApiOkResponse({ type: OrderResponseDto })
  vendorOrderDetail(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
  ) {
    return this.ordersService.vendorOrderDetail(vendorId, id);
  }

  @UseGuards(VendorPermissionGuard)
  @Patch('vendors/:vendorId/orders/:id/status')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @ApiOkResponse({ type: OrderBaseResponseDto })
  updateOrderStatus(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentVendorContext() vendorContext: VendorContext | undefined,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateOrderStatus(
      vendorId,
      user.id,
      vendorContext,
      id,
      dto.status,
      dto.restock ?? false,
    );
  }

  @UseGuards(VendorPermissionGuard)
  @RequireVendorPermissions('shipments:write')
  @Idempotent()
  @Post('vendors/:vendorId/orders/:id/shipments')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @ApiCreatedResponse({ type: CreateShipmentResponseDto })
  createShipment(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateShipmentDto,
  ) {
    return this.ordersService.createShipment(vendorId, user.id, id, dto);
  }

  @UseGuards(VendorPermissionGuard)
  @RequireVendorPermissions('orders:fulfill')
  @Post('vendors/:vendorId/orders/:id/shipments/:shipmentId/events')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @ApiOperation({
    summary: 'Append carrier/delivery tracking event to shipment',
  })
  @ApiCreatedResponse({ type: ShipmentEventDto })
  addShipmentEvent(
    @CurrentVendor() vendorId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
    @Body() dto: CreateShipmentEventDto,
  ) {
    return this.ordersService.addShipmentEvent(
      vendorId,
      user.id,
      id,
      shipmentId,
      dto,
    );
  }
}
