import {
  Controller,
  Get,
  Post,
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
import { WishlistService } from './wishlist.service';
import { AddWishlistItemDto } from './dto/add-wishlist-item.dto';
import {
  WishlistItemBaseDto,
  WishlistItemDto,
} from './dto/wishlist-response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  CurrentUser,
  RequestWithUser,
} from '../../common/decorators/current-user.decorator';

@ApiTags('Wishlist')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  @ApiPaginatedResponse(WishlistItemDto)
  findAll(
    @CurrentUser() user: RequestWithUser['user'],
    @Query() query: PaginationQueryDto,
  ) {
    return this.wishlistService.findAll(user.sub, query);
  }

  @Post()
  @ApiCreatedResponse({ type: WishlistItemBaseDto })
  addItem(
    @CurrentUser() user: RequestWithUser['user'],
    @Body() dto: AddWishlistItemDto,
  ) {
    return this.wishlistService.addItem(user.sub, dto.productVariantId);
  }

  @Delete(':variantId')
  @ApiOkResponse({ type: SuccessResponseDto })
  removeItem(
    @CurrentUser() user: RequestWithUser['user'],
    @Param('variantId') variantId: string,
  ) {
    return this.wishlistService.removeItem(user.sub, variantId);
  }
}
