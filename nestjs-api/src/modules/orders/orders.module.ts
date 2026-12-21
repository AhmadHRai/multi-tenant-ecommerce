import { Module } from '@nestjs/common';
import { OrderStockHelper } from './order-stock.helper';
import { OrderShipmentsService } from './order-shipments.service';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [OrdersController],
  providers: [OrderStockHelper, OrderShipmentsService, OrdersService],
  exports: [OrdersService, OrderStockHelper, OrderShipmentsService],
})
export class OrdersModule {}
