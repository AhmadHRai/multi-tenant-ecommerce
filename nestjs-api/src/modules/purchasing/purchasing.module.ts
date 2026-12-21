import { Module } from '@nestjs/common';
import { PurchasingService } from './purchasing.service';
import { SuppliersService } from './suppliers.service';
import { PurchaseOrderReceivingService } from './purchase-order-receiving.service';
import { SuppliersController } from './suppliers.controller';
import { PurchaseOrdersController } from './purchase-orders.controller';
import { InventoryModule } from '../inventory/inventory.module';

@Module({
  imports: [InventoryModule],
  controllers: [SuppliersController, PurchaseOrdersController],
  providers: [
    PurchasingService,
    SuppliersService,
    PurchaseOrderReceivingService,
  ],
  exports: [PurchasingService, SuppliersService, PurchaseOrderReceivingService],
})
export class PurchasingModule {}
