import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { VendorsController } from './vendors.controller';
import { VendorsService } from './vendors.service';
import { VendorMembersService } from './vendor-members.service';

@Module({
  imports: [NotificationsModule],
  controllers: [VendorsController],
  providers: [VendorsService, VendorMembersService],
  exports: [VendorsService, VendorMembersService],
})
export class VendorsModule {}
