import { Module } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { VendorReviewsController } from './vendor-reviews.controller';
import { AdminReviewsController } from './admin-reviews.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [
    ReviewsController,
    VendorReviewsController,
    AdminReviewsController,
  ],
  providers: [ReviewsService],
})
export class ReviewsModule {}
