import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SuccessResponseDto } from '../../common/dto/common-response.dto';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { AddressesService } from './addresses.service';
import {
  AddressResponseDto,
  CreateAddressDto,
  UpdateAddressDto,
} from './dto/address.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Addresses')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('addresses')
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Post()
  @ApiCreatedResponse({ type: AddressResponseDto })
  create(@CurrentUser() user: { sub: string }, @Body() dto: CreateAddressDto) {
    return this.addressesService.create(user.sub, dto);
  }

  @Get()
  @ApiPaginatedResponse(AddressResponseDto)
  findAll(
    @CurrentUser() user: { sub: string },
    @Query() query: PaginationQueryDto,
  ) {
    return this.addressesService.findAll(user.sub, query);
  }

  @Get(':id')
  @ApiOkResponse({ type: AddressResponseDto })
  findOne(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.addressesService.findOne(user.sub, id);
  }

  @Patch(':id')
  @ApiOkResponse({ type: AddressResponseDto })
  update(
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.addressesService.update(user.sub, id, dto);
  }

  @Delete(':id')
  @ApiOkResponse({ type: SuccessResponseDto })
  remove(@CurrentUser() user: { sub: string }, @Param('id') id: string) {
    return this.addressesService.remove(user.sub, id);
  }
}
