import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductVariantsService } from './product-variants.service';
import { ProductsQueryService } from './products-query.service';
import { ProductModerationService } from './product-moderation.service';
import { VendorProductsController } from './vendor-products.controller';
import { PublicProductsController } from './public-products.controller';
import { AdminProductsController } from './admin-products.controller';

@Module({
  controllers: [
    VendorProductsController,
    PublicProductsController,
    AdminProductsController,
  ],
  providers: [
    ProductsService,
    ProductVariantsService,
    ProductsQueryService,
    ProductModerationService,
  ],
  exports: [
    ProductsService,
    ProductVariantsService,
    ProductsQueryService,
    ProductModerationService,
  ],
})
export class ProductsModule {}
