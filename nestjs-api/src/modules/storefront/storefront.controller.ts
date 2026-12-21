import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SuccessResponseDto } from '../../common/dto/common-response.dto';
import { StorefrontService } from './storefront.service';
import {
  ResolvedStoreSectionDto,
  StoreSectionDto,
  UpdateSocialLinksResponseDto,
} from './dto/storefront-response.dto';
import { UpdateVendorThemeDto } from './dto/update-vendor-theme.dto';
import { CreateStoreSectionDto } from './dto/create-store-section.dto';
import { UpdateStoreSectionDto } from './dto/update-store-section.dto';
import { ReorderSectionsDto } from './dto/reorder-sections.dto';
import { UpdateSocialLinksDto } from './dto/update-social-links.dto';
import { UpdatePoliciesDto } from './dto/update-policies.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import type { RequestWithUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Storefront')
@ApiBearerAuth('bearer')
@Controller('vendors/:vendorId')
export class StorefrontController {
  constructor(private readonly storefrontService: StorefrontService) {}

  @Patch('theme')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiOkResponse({ type: SuccessResponseDto })
  updateVendorTheme(
    @Param('vendorId') vendorId: string,
    @Body() dto: UpdateVendorThemeDto,
  ) {
    return this.storefrontService.updateVendorTheme(vendorId, dto);
  }

  @Get('sections')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOkResponse({ type: [ResolvedStoreSectionDto] })
  getVendorSections(
    @Param('vendorId') vendorId: string,
    @Req() req: Partial<RequestWithUser>,
  ) {
    return this.storefrontService.getVendorSectionsForActor(
      vendorId,
      req.user?.id,
    );
  }

  @Post('sections')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiCreatedResponse({ type: StoreSectionDto })
  createSection(
    @Param('vendorId') vendorId: string,
    @Body() dto: CreateStoreSectionDto,
  ) {
    return this.storefrontService.createSection(vendorId, dto);
  }

  @Patch('sections/:sectionId')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiOkResponse({ type: StoreSectionDto })
  updateSection(
    @Param('vendorId') vendorId: string,
    @Param('sectionId') sectionId: string,
    @Body() dto: UpdateStoreSectionDto,
  ) {
    if ('type' in dto && dto.type !== undefined) {
      throw new BadRequestException('Cannot change section type');
    }
    return this.storefrontService.updateSection(vendorId, sectionId, dto);
  }

  @Delete('sections/:sectionId')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiOkResponse({ type: SuccessResponseDto })
  deleteSection(
    @Param('vendorId') vendorId: string,
    @Param('sectionId') sectionId: string,
  ) {
    return this.storefrontService.deleteSection(vendorId, sectionId);
  }

  @Post('sections/reorder')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiCreatedResponse({ type: SuccessResponseDto })
  reorderSections(
    @Param('vendorId') vendorId: string,
    @Body() dto: ReorderSectionsDto,
  ) {
    return this.storefrontService.reorderSections(vendorId, dto.sectionIds);
  }

  @Patch('social-links')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiOkResponse({ type: UpdateSocialLinksResponseDto })
  updateSocialLinks(
    @Param('vendorId') vendorId: string,
    @Body() dto: UpdateSocialLinksDto,
  ) {
    return this.storefrontService.updateSocialLinks(vendorId, dto);
  }

  @Patch('policies')
  @UseGuards(JwtAuthGuard, VendorPermissionGuard)
  @RequireVendorPermissions('storefront:write')
  @ApiOkResponse({ type: SuccessResponseDto })
  updatePolicies(
    @Param('vendorId') vendorId: string,
    @Body() dto: UpdatePoliciesDto,
  ) {
    return this.storefrontService.updatePolicies(vendorId, dto);
  }
}
