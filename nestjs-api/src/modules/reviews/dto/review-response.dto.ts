import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewStatus } from '@prisma/client';

export class ReviewUserSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  email?: string;
}

export class ReviewVendorSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;
}

export class ReviewProductSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  vendorId?: string;

  @ApiPropertyOptional({ type: ReviewVendorSummaryDto })
  vendor?: ReviewVendorSummaryDto;
}

export class ReviewResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  orderItemId: string;

  @ApiProperty()
  rating: number;

  @ApiProperty({ type: String, nullable: true })
  title: string | null;

  @ApiProperty({ type: String, nullable: true })
  body: string | null;

  @ApiProperty({ type: [String] })
  photos: string[];

  @ApiProperty()
  isVerifiedPurchase: boolean;

  @ApiProperty({ enum: ReviewStatus })
  status: ReviewStatus;

  @ApiPropertyOptional()
  moderatedByPlatform?: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  moderationReason?: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  moderatedAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ type: ReviewUserSummaryDto })
  user?: ReviewUserSummaryDto;

  @ApiPropertyOptional({ type: ReviewProductSummaryDto })
  product?: ReviewProductSummaryDto;
}

export class ReviewEligibilityResponseDto {
  @ApiProperty()
  isEligible: boolean;

  @ApiPropertyOptional()
  orderItemId?: string;

  @ApiPropertyOptional({ type: ReviewResponseDto, nullable: true })
  existingReview?: ReviewResponseDto | null;
}

export class ReviewDistributionDto {
  @ApiProperty({ example: 0 })
  '1': number;

  @ApiProperty({ example: 0 })
  '2': number;

  @ApiProperty({ example: 1 })
  '3': number;

  @ApiProperty({ example: 2 })
  '4': number;

  @ApiProperty({ example: 5 })
  '5': number;
}

export class ReviewAggregatesResponseDto {
  @ApiProperty({ example: 4.5 })
  averageRating: number;

  @ApiProperty({ example: 8 })
  totalCount: number;

  @ApiProperty({ type: ReviewDistributionDto })
  distribution: ReviewDistributionDto;
}
