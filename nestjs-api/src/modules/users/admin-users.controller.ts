import {
  Body,
  Controller,
  Delete,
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
  ApiTags,
} from '@nestjs/swagger';
import { PlatformRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PlatformRoles } from '../../common/decorators/roles.decorator';
import { SuccessMessageResponseDto } from '../../common/dto/common-response.dto';
import { ApiPaginatedResponse } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import {
  AdminCreateUserDto,
  AdminUpdatePasswordDto,
  AdminUpdateUserDto,
  AdminUserDto,
  AdminUsersQueryDto,
} from './dto/admin-users.dto';
import { UsersService } from './users.service';

@ApiTags('Admin Users')
@ApiBearerAuth('bearer')
@Controller('admin/users')
@UseGuards(JwtAuthGuard, PlatformRolesGuard)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_support)
  @ApiPaginatedResponse(AdminUserDto)
  findAll(@Query() query: AdminUsersQueryDto) {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_support)
  @ApiOkResponse({ type: AdminUserDto })
  findOne(@Param('id') id: string): Promise<AdminUserDto> {
    return this.usersService.findOneAdmin(id);
  }

  @Post()
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiCreatedResponse({ type: AdminUserDto })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() data: AdminCreateUserDto,
  ): Promise<AdminUserDto> {
    return this.usersService.createByAdmin(actor.id, data);
  }

  @Patch(':id')
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiOkResponse({ type: AdminUserDto })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() data: AdminUpdateUserDto,
  ): Promise<AdminUserDto> {
    return this.usersService.updateByAdmin(actor.id, id, data);
  }

  @Patch(':id/password')
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiOkResponse({ type: AdminUserDto })
  updatePassword(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
    @Body() data: AdminUpdatePasswordDto,
  ): Promise<AdminUserDto> {
    return this.usersService.updatePasswordByAdmin(actor.id, id, data.password);
  }

  @Delete(':id')
  @PlatformRoles(PlatformRole.platform_admin)
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  delete(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<SuccessMessageResponseDto> {
    return this.usersService.deleteByAdmin(actor.id, id);
  }
}
