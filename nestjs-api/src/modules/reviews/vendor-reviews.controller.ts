import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentVendor } from '../../common/decorators/current-user.decorator';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { ReviewResponseDto } from './dto/review-response.dto';
import { UpdateReviewStatusDto } from './dto/update-review-status.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/reviews')
export class VendorReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @RequireVendorPermissions('reviews:moderate')
  @ApiPaginatedResponse(ReviewResponseDto)
  findByVendor(
    @CurrentVendor() vendorId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.reviewsService.findByVendor(vendorId, query);
  }

  @Patch(':id/status')
  @RequireVendorPermissions('reviews:moderate')
  @ApiOkResponse({ type: ReviewResponseDto })
  updateStatus(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateReviewStatusDto,
  ) {
    return this.reviewsService.updateStatus(id, dto, vendorId);
  }
}
