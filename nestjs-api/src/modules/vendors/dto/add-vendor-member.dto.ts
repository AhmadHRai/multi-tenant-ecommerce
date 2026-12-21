import { IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { VendorMemberStatus } from '@prisma/client';

export class AddVendorMemberDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  roleId?: string;

  @IsOptional()
  @IsString()
  roleSlug?: string;
}

export class UpdateVendorMemberDto {
  @IsOptional()
  @IsString()
  roleId?: string;

  @IsOptional()
  @IsEnum(VendorMemberStatus)
  status?: VendorMemberStatus;
}
