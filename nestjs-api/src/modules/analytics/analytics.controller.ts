import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PlatformRole } from '@prisma/client';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { AnalyticsService } from './analytics.service';
import {
  AdminAnalyticsOverviewDto,
  AnalyticsDateRangeQueryDto,
  ReorderQueueItemDto,
  ReorderQueueQueryDto,
  SalesSeriesPointDto,
  SalesSeriesQueryDto,
  TopProductResponseDto,
  TopProductsQueryDto,
  VendorAnalyticsOverviewDto,
} from './dto/analytics.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { PlatformRoles } from '../../common/decorators/roles.decorator';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { CurrentVendor } from '../../common/decorators/current-user.decorator';

@ApiTags('Analytics')
@ApiBearerAuth('bearer')
@Controller()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('vendors/:vendorId/analytics/overview')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('analytics:read')
  @ApiOkResponse({ type: VendorAnalyticsOverviewDto })
  getVendorOverview(
    @CurrentVendor() vendorId: string,
    @Query() query: AnalyticsDateRangeQueryDto,
  ) {
    return this.analyticsService.getVendorOverview(vendorId, query);
  }

  @Get('vendors/:vendorId/analytics/sales-series')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('analytics:read')
  @ApiOkResponse({ type: [SalesSeriesPointDto] })
  getSalesSeries(
    @CurrentVendor() vendorId: string,
    @Query() query: SalesSeriesQueryDto,
  ) {
    return this.analyticsService.getSalesSeries(vendorId, query);
  }

  @Get('vendors/:vendorId/analytics/top-products')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('analytics:read')
  @ApiPaginatedResponse(TopProductResponseDto)
  getTopProducts(
    @CurrentVendor() vendorId: string,
    @Query() query: TopProductsQueryDto,
  ) {
    return this.analyticsService.getTopProducts(vendorId, query);
  }

  @Get('vendors/:vendorId/analytics/reorder-queue')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('analytics:read')
  @ApiPaginatedResponse(ReorderQueueItemDto)
  getReorderQueue(
    @CurrentVendor() vendorId: string,
    @Query() query: ReorderQueueQueryDto,
  ) {
    return this.analyticsService.getReorderQueue(vendorId, query);
  }

  @Get('admin/analytics/overview')
  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_ops)
  @ApiOkResponse({ type: AdminAnalyticsOverviewDto })
  getAdminOverview() {
    return this.analyticsService.getAdminOverview();
  }
}
