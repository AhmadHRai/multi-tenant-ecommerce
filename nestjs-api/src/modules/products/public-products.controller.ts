import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@Controller('products')
export class PublicProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiPaginatedResponse(ProductResponseDto)
  findAll(@Query() query: PaginationQueryDto) {
    return this.productsService.findAllPublic(query);
  }

  @Get('featured')
  @ApiPaginatedResponse(ProductResponseDto)
  findFeatured(@Query() query: PaginationQueryDto) {
    return this.productsService.findFeaturedPublic(query);
  }

  @Get('hot-deals')
  @ApiPaginatedResponse(ProductResponseDto)
  findHotDeals(@Query() query: PaginationQueryDto) {
    return this.productsService.findHotDealsPublic(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponseDto })
  findOne(@Param('id') id: string) {
    return this.productsService.findOnePublic(id);
  }

  @Get('vendor/:slug')
  @ApiPaginatedResponse(ProductResponseDto)
  findByVendor(
    @Param('slug') slug: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.productsService.findPublicByVendorSlug(slug, query);
  }

  @Get('category/:slug')
  @ApiPaginatedResponse(ProductResponseDto)
  findByCategory(
    @Param('slug') slug: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.productsService.findPublicByCategorySlug(slug, query);
  }
}
