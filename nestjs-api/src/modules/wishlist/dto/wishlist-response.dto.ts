import { ApiProperty } from '@nestjs/swagger';
import { ProductStatus, VendorStatus } from '@prisma/client';

export class WishlistImageDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty({ type: String, nullable: true })
  variantId: string | null;

  @ApiProperty()
  url: string;

  @ApiProperty()
  order: number;
}

export class WishlistVendorDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ enum: VendorStatus })
  status: VendorStatus;

  @ApiProperty({ type: String, nullable: true })
  logoUrl: string | null;

  @ApiProperty({ type: String, nullable: true })
  bannerUrl: string | null;
}

export class WishlistProductDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  categoryId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ enum: ProductStatus })
  status: ProductStatus;

  @ApiProperty({ type: String, nullable: true })
  basePrice: string | null;

  @ApiProperty()
  avgRating: number;

  @ApiProperty()
  reviewCount: number;

  @ApiProperty({ type: WishlistVendorDto })
  vendor: WishlistVendorDto;

  @ApiProperty({ type: [WishlistImageDto] })
  images: WishlistImageDto[];
}

export class WishlistVariantDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  productId: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ type: String, example: '29.99' })
  price: string;

  @ApiProperty({ type: String, nullable: true })
  compareAtPrice: string | null;

  @ApiProperty()
  trackInventory: boolean;

  @ApiProperty()
  stock: number;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  attributes: Record<string, unknown> | null;

  @ApiProperty()
  isDefault: boolean;

  @ApiProperty({ type: [WishlistImageDto] })
  images: WishlistImageDto[];

  @ApiProperty({ type: WishlistProductDto })
  product: WishlistProductDto;
}

export class WishlistItemBaseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  productVariantId: string;

  @ApiProperty()
  createdAt: Date;
}

export class WishlistItemDto extends WishlistItemBaseDto {
  @ApiProperty({ type: WishlistVariantDto })
  variant: WishlistVariantDto;
}
