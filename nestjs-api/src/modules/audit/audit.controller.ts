import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PlatformRole } from '@prisma/client';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { AuditService } from './audit.service';
import {
  AdminAuditLogQueryDto,
  AuditLogQueryDto,
  AuditLogResponseDto,
} from './dto/audit-log-query.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { PlatformRoles } from '../../common/decorators/roles.decorator';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { CurrentVendor } from '../../common/decorators/current-user.decorator';

@ApiTags('Audit Logs')
@ApiBearerAuth('bearer')
@Controller()
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('vendors/:vendorId/audit-logs')
  @ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('audit:read')
  @ApiPaginatedResponse(AuditLogResponseDto)
  findVendorAuditLogs(
    @CurrentVendor() vendorId: string,
    @Query() query: AuditLogQueryDto,
  ) {
    return this.auditService.findPaginated({
      vendorId,
      action: query.action,
      entityType: query.entityType,
      actorId: query.actorId,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
  }

  @Get('admin/audit-logs')
  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiPaginatedResponse(AuditLogResponseDto)
  findAdminAuditLogs(@Query() query: AdminAuditLogQueryDto) {
    return this.auditService.findPaginated({
      vendorId: query.vendorId,
      action: query.action,
      entityType: query.entityType,
      actorId: query.actorId,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
  }
}
