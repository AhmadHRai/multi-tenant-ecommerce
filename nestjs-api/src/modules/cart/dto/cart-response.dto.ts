import { ApiProperty } from '@nestjs/swagger';
import { ProductStatus, VendorStatus } from '@prisma/client';

export class CartImageDto {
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

export class CartInventoryLevelDto {
  @ApiProperty()
  onHand: number;

  @ApiProperty()
  reserved: number;

  @ApiProperty()
  warehouseId: string;
}

export class CartVendorDto {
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

  @ApiProperty({ type: String, example: '0.00' })
  flatShippingFee: string;
}

export class CartProductDto {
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

  @ApiProperty({ type: String, nullable: true })
  specifications: string | null;

  @ApiProperty({ enum: ProductStatus })
  status: ProductStatus;

  @ApiProperty({ type: String, nullable: true })
  basePrice: string | null;

  @ApiProperty()
  avgRating: number;

  @ApiProperty()
  reviewCount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: CartVendorDto })
  vendor: CartVendorDto;

  @ApiProperty({ type: [CartImageDto] })
  images: CartImageDto[];
}

export class CartVariantDto {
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

  @ApiProperty({ type: String, example: '12.00' })
  costPrice: string;

  @ApiProperty({ type: String, nullable: true })
  barcode: string | null;

  @ApiProperty()
  trackInventory: boolean;

  @ApiProperty()
  stock: number;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  attributes: Record<string, unknown> | null;

  @ApiProperty()
  isDefault: boolean;

  @ApiProperty({ type: [CartImageDto] })
  images: CartImageDto[];

  @ApiProperty({ type: [CartInventoryLevelDto] })
  inventoryLevels: CartInventoryLevelDto[];

  @ApiProperty({ type: CartProductDto })
  product: CartProductDto;
}

export class CartItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  cartId: string;

  @ApiProperty()
  productVariantId: string;

  @ApiProperty()
  quantity: number;

  @ApiProperty({ type: String, example: '29.99' })
  priceAtAdd: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: CartVariantDto })
  variant: CartVariantDto;
}

export class CartResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  userId: string | null;

  @ApiProperty({ type: String, nullable: true })
  guestId: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: [CartItemDto] })
  items: CartItemDto[];
}

export class CartMergeResponseDto {
  @ApiProperty({ type: CartResponseDto })
  cart: CartResponseDto;

  @ApiProperty({ type: [String] })
  warnings: string[];
}
