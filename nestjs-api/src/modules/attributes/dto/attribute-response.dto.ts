import { ApiProperty } from '@nestjs/swagger';

export class AttributeDefinitionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}
