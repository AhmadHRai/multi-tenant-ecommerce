import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus, VendorMemberStatus, VendorStatus } from '@prisma/client';

export class VendorSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: String, nullable: true })
  logoUrl: string | null;

  @ApiProperty({ type: String, nullable: true })
  bannerUrl: string | null;
}

export class VendorResponseDto extends VendorSummaryDto {
  @ApiProperty({ enum: VendorStatus })
  status: VendorStatus;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  theme: Record<string, unknown> | null;

  @ApiProperty({ type: String, example: '0.00' })
  flatShippingFee: string;

  @ApiProperty({ type: [String] })
  featuredProductIds: string[];

  @ApiProperty({ type: String, nullable: true })
  aboutText: string | null;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  socialLinks: Record<string, unknown> | null;

  @ApiProperty({ type: String, nullable: true })
  returnPolicy: string | null;

  @ApiProperty({ type: String, nullable: true })
  shippingPolicy: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  suspensionReason?: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  suspendedAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class VendorRoleResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  vendorId: string | null;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiProperty()
  isSystem: boolean;

  @ApiProperty({ type: [String] })
  permissions: string[];

  @ApiPropertyOptional()
  createdAt?: Date;

  @ApiPropertyOptional()
  updatedAt?: Date;
}

export class MyVendorMembershipDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  roleId: string;

  @ApiProperty({ enum: VendorMemberStatus })
  status: VendorMemberStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: VendorResponseDto })
  vendor: VendorResponseDto;

  @ApiProperty({ type: VendorRoleResponseDto })
  role: VendorRoleResponseDto;
}

export class VendorMemberUserDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ enum: UserStatus })
  status?: UserStatus;
}

export class VendorMemberBaseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  roleId: string;

  @ApiProperty({ enum: VendorMemberStatus })
  status: VendorMemberStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class VendorMemberResponseDto extends VendorMemberBaseDto {
  @ApiProperty({ type: VendorMemberUserDto })
  user: VendorMemberUserDto;

  @ApiProperty({ type: VendorRoleResponseDto })
  role: VendorRoleResponseDto;
}

export class AdminVendorOwnerUserDto {
  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class AdminVendorOwnerRoleDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;
}

export class AdminVendorOwnerMemberDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty()
  roleId: string;

  @ApiProperty({ enum: VendorMemberStatus })
  status: VendorMemberStatus;

  @ApiProperty({ type: AdminVendorOwnerUserDto })
  user: AdminVendorOwnerUserDto;

  @ApiProperty({ type: AdminVendorOwnerRoleDto })
  role: AdminVendorOwnerRoleDto;
}

export class AdminVendorCountsDto {
  @ApiProperty()
  products: number;

  @ApiProperty()
  orders: number;
}

export class AdminVendorListItemDto extends VendorResponseDto {
  @ApiProperty({ type: [AdminVendorOwnerMemberDto] })
  members: AdminVendorOwnerMemberDto[];

  @ApiProperty({ type: AdminVendorCountsDto })
  _count: AdminVendorCountsDto;

  @ApiPropertyOptional()
  inFlightOrdersCount?: number;
}
