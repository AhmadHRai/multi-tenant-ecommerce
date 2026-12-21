import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import {
  CustomerOrderDto,
  CustomersQueryDto,
  VendorCustomerDto,
} from './dto/customers.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { CurrentVendor } from '../../common/decorators/current-user.decorator';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';

@ApiTags('Customers CRM')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @RequireVendorPermissions('customers:read')
  @ApiPaginatedResponse(VendorCustomerDto)
  listVendorCustomers(
    @CurrentVendor() vendorId: string,
    @Query() query: CustomersQueryDto,
  ) {
    return this.customersService.listVendorCustomers(vendorId, query);
  }

  @Get(':userId/orders')
  @RequireVendorPermissions('customers:read')
  @ApiPaginatedResponse(CustomerOrderDto)
  getCustomerOrders(
    @CurrentVendor() vendorId: string,
    @Param('userId') userId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerOrders(vendorId, userId, query);
  }
}
