import { IsString, IsNotEmpty, IsInt, Min } from 'class-validator';

export class AddItemDto {
  @IsString()
  @IsNotEmpty()
  productVariantId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}
