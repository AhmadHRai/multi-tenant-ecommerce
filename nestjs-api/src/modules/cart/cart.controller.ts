import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { CartService } from './cart.service';
import { AddItemDto } from './dto/add-item.dto';
import { CartMergeResponseDto, CartResponseDto } from './dto/cart-response.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { MergeCartDto } from './dto/merge-cart.dto';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  CurrentCartOwner,
  CartOwner,
} from '../../common/decorators/current-cart-owner.decorator';
import {
  CurrentUser,
  RequestWithUser,
} from '../../common/decorators/current-user.decorator';

@ApiTags('Cart')
@ApiBearerAuth('bearer')
@ApiSecurity('x-guest-id')
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  @ApiOkResponse({ type: CartResponseDto })
  getCart(@CurrentCartOwner() owner: CartOwner) {
    return this.cartService.getOrCreateCart(owner);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Post('items')
  @ApiCreatedResponse({ type: CartResponseDto })
  addItem(
    @CurrentCartOwner() owner: CartOwner,
    @Body() addItemDto: AddItemDto,
  ) {
    return this.cartService.addItem(
      owner,
      addItemDto.productVariantId,
      addItemDto.quantity,
    );
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Patch('items/:id')
  @ApiOkResponse({ type: CartResponseDto })
  updateItem(
    @CurrentCartOwner() owner: CartOwner,
    @Param('id') itemId: string,
    @Body() updateItemDto: UpdateItemDto,
  ) {
    return this.cartService.updateItem(owner, itemId, updateItemDto.quantity);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Delete('items/:id')
  @ApiOkResponse({ type: CartResponseDto })
  removeItem(
    @CurrentCartOwner() owner: CartOwner,
    @Param('id') itemId: string,
  ) {
    return this.cartService.removeItem(owner, itemId);
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('merge')
  @ApiOkResponse({ type: CartMergeResponseDto })
  mergeCart(
    @CurrentUser() user: RequestWithUser['user'],
    @Body() mergeCartDto: MergeCartDto,
  ) {
    return this.cartService.mergeCart(user.sub, mergeCartDto.guestId);
  }
}
