import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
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
import { CouponsService } from './coupons.service';
import { CouponResponseDto } from './dto/coupon-response.dto';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { CurrentVendor } from '../../common/decorators/current-user.decorator';

@ApiTags('Coupons')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/coupons')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Post()
  @RequireVendorPermissions('coupons:write')
  @ApiCreatedResponse({ type: CouponResponseDto })
  create(
    @CurrentVendor() vendorId: string,
    @Body() createCouponDto: CreateCouponDto,
  ) {
    return this.couponsService.create(vendorId, createCouponDto);
  }

  @Get()
  @RequireVendorPermissions('coupons:read')
  @ApiPaginatedResponse(CouponResponseDto)
  findAll(
    @CurrentVendor() vendorId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.couponsService.findAll(vendorId, query);
  }

  @Get(':id')
  @RequireVendorPermissions('coupons:read')
  @ApiOkResponse({ type: CouponResponseDto })
  findOne(@CurrentVendor() vendorId: string, @Param('id') id: string) {
    return this.couponsService.findOne(vendorId, id);
  }

  @Put(':id')
  @RequireVendorPermissions('coupons:write')
  @ApiOkResponse({ type: CouponResponseDto })
  update(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Body() updateCouponDto: UpdateCouponDto,
  ) {
    return this.couponsService.update(vendorId, id, updateCouponDto);
  }

  @Delete(':id')
  @RequireVendorPermissions('coupons:write')
  @ApiOkResponse({ type: CouponResponseDto })
  remove(@CurrentVendor() vendorId: string, @Param('id') id: string) {
    return this.couponsService.remove(vendorId, id);
  }
}
