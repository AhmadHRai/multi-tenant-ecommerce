import { IsString, IsOptional, MaxLength } from 'class-validator';

export class UpdatePoliciesDto {
  @IsString()
  @IsOptional()
  @MaxLength(3000)
  returnPolicy?: string;

  @IsString()
  @IsOptional()
  @MaxLength(3000)
  shippingPolicy?: string;
}
