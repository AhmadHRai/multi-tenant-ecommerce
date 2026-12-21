import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  SuccessMessageResponseDto,
  SuccessResponseDto,
} from '../../common/dto/common-response.dto';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { ProductsService } from './products.service';
import {
  CreateProductDto,
  CreateProductVariantDto,
  CreateProductImageDto,
} from './dto/create-product.dto';
import {
  ProductBaseResponseDto,
  ProductImageResponseDto,
  ProductResponseDto,
  ProductVariantResponseDto,
} from './dto/product-response.dto';
import {
  UpdateProductDto,
  UpdateProductVariantDto,
} from './dto/update-product.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VendorPermissionGuard } from '../../common/guards/vendor-permission.guard';
import { RequireVendorPermissions } from '../../common/decorators/vendor-permissions.decorator';
import { CurrentVendor } from '../../common/decorators/current-user.decorator';

@ApiTags('Vendor Products')
@ApiBearerAuth('bearer')
@ApiParam({ name: 'vendorId', type: String, description: 'Vendor ID' })
@UseGuards(JwtAuthGuard, VendorPermissionGuard)
@Controller('vendors/:vendorId/products')
export class VendorProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @RequireVendorPermissions('catalog:write')
  @ApiCreatedResponse({ type: ProductResponseDto })
  create(
    @CurrentVendor() vendorId: string,
    @Body() createProductDto: CreateProductDto,
  ) {
    return this.productsService.create(vendorId, createProductDto);
  }

  @Get()
  @RequireVendorPermissions('catalog:read')
  @ApiPaginatedResponse(ProductResponseDto)
  findAll(
    @CurrentVendor() vendorId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.productsService.findAllByVendor(vendorId, query);
  }

  @Get(':id')
  @RequireVendorPermissions('catalog:read')
  @ApiOkResponse({ type: ProductResponseDto })
  findOne(@CurrentVendor() vendorId: string, @Param('id') id: string) {
    return this.productsService.findOneByVendor(vendorId, id);
  }

  @Put(':id')
  @RequireVendorPermissions('catalog:write')
  @ApiOkResponse({ type: ProductResponseDto })
  update(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(vendorId, id, updateProductDto);
  }

  @Delete(':id')
  @RequireVendorPermissions('catalog:write')
  @ApiOkResponse({ type: ProductBaseResponseDto })
  remove(@CurrentVendor() vendorId: string, @Param('id') id: string) {
    return this.productsService.softDelete(vendorId, id);
  }

  @Post(':id/variants')
  @RequireVendorPermissions('catalog:write')
  @ApiCreatedResponse({ type: ProductVariantResponseDto })
  addVariant(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Body() createVariantDto: CreateProductVariantDto,
  ) {
    return this.productsService.addVariant(vendorId, id, createVariantDto);
  }

  @Put(':id/variants/:variantId')
  @RequireVendorPermissions('catalog:write')
  @ApiOkResponse({ type: ProductVariantResponseDto })
  updateVariant(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Param('variantId') variantId: string,
    @Body() updateVariantDto: UpdateProductVariantDto,
  ) {
    return this.productsService.updateVariant(
      vendorId,
      id,
      variantId,
      updateVariantDto,
    );
  }

  @Delete(':id/variants/:variantId')
  @RequireVendorPermissions('catalog:write')
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  removeVariant(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Param('variantId') variantId: string,
  ) {
    return this.productsService.removeVariant(vendorId, id, variantId);
  }

  @Post(':id/images')
  @RequireVendorPermissions('catalog:write')
  @ApiCreatedResponse({ type: ProductImageResponseDto })
  addImage(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Body() createImageDto: CreateProductImageDto,
  ) {
    return this.productsService.addImage(vendorId, id, createImageDto);
  }

  @Delete(':id/images/:imageId')
  @RequireVendorPermissions('catalog:write')
  @ApiOkResponse({ type: SuccessResponseDto })
  removeImage(
    @CurrentVendor() vendorId: string,
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ) {
    return this.productsService.removeImage(vendorId, id, imageId);
  }
}
