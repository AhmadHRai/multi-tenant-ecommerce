import {
  Body,
  Controller,
  Get,
  Param,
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
import type { User } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateReviewDto } from './dto/create-review.dto';
import {
  ReviewAggregatesResponseDto,
  ReviewEligibilityResponseDto,
  ReviewResponseDto,
} from './dto/review-response.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@ApiBearerAuth('bearer')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiCreatedResponse({ type: ReviewResponseDto })
  upsertReview(
    @CurrentUser() user: User,
    @Body() createReviewDto: CreateReviewDto,
  ) {
    return this.reviewsService.upsertReview(user.id, createReviewDto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiPaginatedResponse(ReviewResponseDto)
  findMyReviews(@CurrentUser() user: User, @Query() query: PaginationQueryDto) {
    return this.reviewsService.findByUser(user.id, query);
  }

  @Get('products/:productId')
  @ApiPaginatedResponse(ReviewResponseDto)
  findByProduct(
    @Param('productId') productId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.reviewsService.findByProduct(productId, query);
  }

  @Get('products/:productId/aggregates')
  @ApiOkResponse({ type: ReviewAggregatesResponseDto })
  getAggregates(@Param('productId') productId: string) {
    return this.reviewsService.getAggregates(productId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('products/:productId/eligibility')
  @ApiOkResponse({ type: ReviewEligibilityResponseDto })
  getEligibility(
    @CurrentUser() user: User,
    @Param('productId') productId: string,
  ) {
    return this.reviewsService.getEligibility(user.id, productId);
  }
}
