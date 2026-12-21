import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { WarehousesService } from './warehouses.service';
import { StockTransfersService } from './stock-transfers.service';
import { InventoryController } from './inventory.controller';
import { WarehousesController } from './warehouses.controller';
import { TransfersController } from './transfers.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [InventoryController, WarehousesController, TransfersController],
  providers: [InventoryService, WarehousesService, StockTransfersService],
  exports: [InventoryService, WarehousesService, StockTransfersService],
})
export class InventoryModule {}
