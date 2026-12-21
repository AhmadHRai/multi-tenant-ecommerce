import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SuccessMessageResponseDto } from '../../common/dto/common-response.dto';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { VendorsService } from './vendors.service';
import { ApplyVendorDto } from './dto/apply-vendor.dto';
import {
  AddVendorMemberDto,
  UpdateVendorMemberDto,
} from './dto/add-vendor-member.dto';
import {
  AdminVendorListItemDto,
  MyVendorMembershipDto,
  VendorMemberBaseDto,
  VendorMemberResponseDto,
  VendorResponseDto,
  VendorRoleResponseDto,
  VendorSummaryDto,
} from './dto/vendor-response.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { UpdateVendorStatusDto } from './dto/update-vendor-status.dto';
import { AdminVendorsQueryDto } from './dto/admin-vendors-query.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { PlatformRoles } from '../../common/decorators/roles.decorator';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import type { RequestWithUser } from '../../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Vendors & Team')
@ApiBearerAuth('bearer')
@Controller('vendors')
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Post('apply')
  @UseGuards(JwtAuthGuard)
  @ApiCreatedResponse({ type: VendorResponseDto })
  apply(@Req() req: RequestWithUser, @Body() applyVendorDto: ApplyVendorDto) {
    return this.vendorsService.apply(req.user.id, applyVendorDto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({ type: [MyVendorMembershipDto] })
  findMyVendors(@Req() req: RequestWithUser) {
    return this.vendorsService.findMyVendors(req.user.id);
  }

  @Get()
  @ApiPaginatedResponse(VendorSummaryDto)
  findAllActive(@Query() query: PaginationQueryDto) {
    return this.vendorsService.findAllActive(query);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(
    PlatformRole.platform_admin,
    PlatformRole.platform_ops,
    PlatformRole.platform_support,
  )
  @ApiPaginatedResponse(AdminVendorListItemDto)
  findAll(@Query() query: AdminVendorsQueryDto) {
    return this.vendorsService.findAll(query);
  }

  @Get(':slug')
  @ApiOkResponse({ type: VendorResponseDto })
  findBySlug(@Param('slug') slug: string) {
    return this.vendorsService.findBySlug(slug);
  }

  @Patch(':vendorId/status')
  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_ops)
  @ApiOkResponse({ type: VendorResponseDto })
  updateStatus(
    @Req() req: RequestWithUser,
    @Param('vendorId') vendorId: string,
    @Body() updateVendorStatusDto: UpdateVendorStatusDto,
  ) {
    return this.vendorsService.updateStatus(
      vendorId,
      updateVendorStatusDto,
      req.user.id,
    );
  }

  @Delete('admin/:vendorId')
  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  deleteByAdmin(
    @Req() req: RequestWithUser,
    @Param('vendorId') vendorId: string,
  ) {
    return this.vendorsService.deleteVendorByAdmin(vendorId, req.user.id);
  }

  @Patch(':vendorId')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('settings:write')
  @ApiOkResponse({ type: VendorResponseDto })
  update(
    @Param('vendorId') vendorId: string,
    @Body() updateVendorDto: UpdateVendorDto,
  ) {
    return this.vendorsService.update(vendorId, updateVendorDto);
  }

  @Get(':vendorId/roles')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('team:read')
  @ApiPaginatedResponse(VendorRoleResponseDto)
  getRoles(
    @Param('vendorId') vendorId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.vendorsService.getRoles(vendorId, query);
  }

  @Get(':vendorId/members')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('team:read')
  @ApiPaginatedResponse(VendorMemberResponseDto)
  getMembers(
    @Param('vendorId') vendorId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.vendorsService.getMembers(vendorId, query);
  }

  @Post(':vendorId/members')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('team:manage')
  @ApiCreatedResponse({ type: VendorMemberResponseDto })
  addMember(
    @Req() req: RequestWithUser,
    @Param('vendorId') vendorId: string,
    @Body() addVendorMemberDto: AddVendorMemberDto,
  ) {
    return this.vendorsService.addMember(
      vendorId,
      addVendorMemberDto,
      req.user.id,
      req.vendorContext,
    );
  }

  @Patch(':vendorId/members/:memberId')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('team:manage')
  @ApiOkResponse({ type: VendorMemberResponseDto })
  updateMember(
    @Req() req: RequestWithUser,
    @Param('vendorId') vendorId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateVendorMemberDto,
  ) {
    return this.vendorsService.updateMember(
      vendorId,
      memberId,
      dto,
      req.user.id,
      req.vendorContext,
    );
  }

  @Delete(':vendorId/members/:memberId')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('team:manage')
  @ApiOkResponse({ type: VendorMemberBaseDto })
  removeMember(
    @Req() req: RequestWithUser,
    @Param('vendorId') vendorId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.vendorsService.removeMember(
      vendorId,
      memberId,
      req.user.id,
      req.vendorContext,
    );
  }
}
