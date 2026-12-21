import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PlatformRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PlatformRoles } from '../../common/decorators/roles.decorator';
import { SuccessMessageResponseDto } from '../../common/dto/common-response.dto';
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import {
  AdminProductItemDto,
  AdminProductsQueryDto,
  AdminUpdateProductStatusDto,
} from './dto/admin-products.dto';
import { ProductsService } from './products.service';

@ApiTags('Admin Products')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, PlatformRolesGuard)
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @PlatformRoles(
    PlatformRole.platform_admin,
    PlatformRole.platform_ops,
    PlatformRole.platform_support,
  )
  @ApiPaginatedResponse(AdminProductItemDto)
  findAll(@Query() query: AdminProductsQueryDto) {
    return this.productsService.findAllAdmin(query);
  }

  @Get(':id')
  @PlatformRoles(
    PlatformRole.platform_admin,
    PlatformRole.platform_ops,
    PlatformRole.platform_support,
  )
  @ApiOkResponse({ type: AdminProductItemDto })
  findOne(@Param('id') id: string) {
    return this.productsService.findOneAdmin(id);
  }

  @Patch(':id/status')
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_ops)
  @ApiOkResponse({ type: AdminProductItemDto })
  updateStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminUpdateProductStatusDto,
  ) {
    return this.productsService.updateStatusByAdmin(id, dto, actor.id);
  }

  @Delete(':id')
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  delete(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<SuccessMessageResponseDto> {
    return this.productsService.deleteByAdmin(id, actor.id);
  }
}
