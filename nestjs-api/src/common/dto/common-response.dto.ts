import { ApiProperty } from '@nestjs/swagger';

/** Standard boolean acknowledgement response DTO. */
export class SuccessResponseDto {
  @ApiProperty({ example: true })
  success: boolean;
}

/** Standard acknowledgement response DTO with an informational message. */
export class SuccessMessageResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Operation completed successfully.' })
  message: string;
}

/** Standard informational message response DTO. */
export class MessageResponseDto {
  @ApiProperty({ example: 'Request processed.' })
  message: string;
}
