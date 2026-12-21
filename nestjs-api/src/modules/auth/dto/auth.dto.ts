import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DevicePlatform,
  PlatformRole,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
} from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'buyer@platform.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 1 })
  @IsString()
  @MinLength(1)
  password: string;

  @ApiPropertyOptional({ example: 'iPhone 15 Pro' })
  @IsOptional()
  @IsString()
  deviceName?: string;

  @ApiPropertyOptional({ enum: DevicePlatform })
  @IsOptional()
  @IsEnum(DevicePlatform)
  platform?: DevicePlatform;

  @ApiPropertyOptional({ example: '1.0.0' })
  @IsOptional()
  @IsString()
  appVersion?: string;
}

export class RegisterDto {
  @ApiProperty({ example: 'buyer@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Jane Doe' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({ minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: 'iPhone 15 Pro' })
  @IsOptional()
  @IsString()
  deviceName?: string;

  @ApiPropertyOptional({ enum: DevicePlatform })
  @IsOptional()
  @IsEnum(DevicePlatform)
  platform?: DevicePlatform;

  @ApiPropertyOptional({ example: '1.0.0' })
  @IsOptional()
  @IsString()
  appVersion?: string;
}

export class VerifyTokenDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  token: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  refresh_token: string;
}

export class LogoutDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  refresh_token?: string;
}

export class LogoutAllDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  unregisterDevices?: boolean;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'buyer@platform.local' })
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  token: string;

  @ApiProperty({ minLength: 6 })
  @IsString()
  @MinLength(6)
  newPassword: string;
}

export class AuthSessionDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: String, nullable: true })
  deviceName: string | null;

  @ApiProperty({ enum: DevicePlatform, nullable: true })
  platform: DevicePlatform | null;

  @ApiProperty({ type: String, nullable: true })
  appVersion: string | null;

  @ApiProperty({ type: String, nullable: true })
  ipAddress: string | null;

  @ApiProperty({ type: String, nullable: true })
  userAgent: string | null;

  @ApiProperty()
  expiresAt: Date;

  @ApiProperty()
  createdAt: Date;
}

export class RefreshResponseDto {
  @ApiProperty()
  access_token: string;

  @ApiProperty()
  refresh_token: string;

  @ApiProperty({ example: 900 })
  expires_in: number;
}

export class VerifyTokenResponseDto {
  @ApiProperty()
  sub: string;

  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: PlatformRole })
  role: PlatformRole;

  @ApiProperty({ enum: PlatformRole })
  platformRole: PlatformRole;

  @ApiProperty({ enum: UserStatus })
  status: UserStatus;
}

export class LogoutAllResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 3 })
  revokedCount: number;
}

export class AuthUserMembershipVendorDto {
  @ApiProperty({ enum: VendorStatus })
  status: VendorStatus;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;
}

export class AuthUserMembershipRoleDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: [String] })
  permissions: string[];
}

export class AuthUserMembershipDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  vendorId: string;

  @ApiProperty({ enum: VendorMemberStatus })
  status: VendorMemberStatus;

  @ApiProperty({ type: AuthUserMembershipRoleDto })
  role: AuthUserMembershipRoleDto;

  @ApiProperty({ type: AuthUserMembershipVendorDto })
  vendor: AuthUserMembershipVendorDto;
}

export class AuthSessionUserDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: PlatformRole })
  role: PlatformRole;

  @ApiProperty({ enum: PlatformRole })
  platformRole: PlatformRole;

  @ApiProperty({ enum: UserStatus })
  status: UserStatus;

  @ApiProperty({ type: [AuthUserMembershipDto] })
  memberships: AuthUserMembershipDto[];
}

export class AuthSessionResponseDto {
  @ApiProperty()
  access_token: string;

  @ApiProperty()
  refresh_token: string;

  @ApiProperty({ example: 900 })
  expires_in: number;

  @ApiProperty({ type: AuthSessionUserDto })
  user: AuthSessionUserDto;

  @ApiProperty({ type: [String] })
  cartMergeWarnings: string[];
}
