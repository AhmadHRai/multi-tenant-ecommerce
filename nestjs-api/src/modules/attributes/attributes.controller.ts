import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { AttributesService } from './attributes.service';
import { AttributeDefinitionDto } from './dto/attribute-response.dto';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/roles.guard';
import { PlatformRoles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Attributes')
@ApiBearerAuth('bearer')
@Controller('attributes')
export class AttributesController {
  constructor(private readonly attributesService: AttributesService) {}

  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_ops)
  @Post()
  @ApiCreatedResponse({ type: AttributeDefinitionDto })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() createAttributeDto: CreateAttributeDto,
  ) {
    return this.attributesService.create(createAttributeDto, actor.id);
  }

  @Get()
  @ApiPaginatedResponse(AttributeDefinitionDto)
  findAll(@Query() query: PaginationQueryDto) {
    return this.attributesService.findAll(query);
  }

  @UseGuards(JwtAuthGuard, PlatformRolesGuard)
  @PlatformRoles(PlatformRole.platform_admin, PlatformRole.platform_ops)
  @Delete(':id')
  @ApiOkResponse({ type: AttributeDefinitionDto })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param('id') id: string) {
    return this.attributesService.remove(id, actor.id);
  }
}
