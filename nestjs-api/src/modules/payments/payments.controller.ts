import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Idempotent } from '../../common/idempotency/idempotency.decorator';
import {
  MockConfirmPaymentDto,
  PaymentIntentResponseDto,
} from './dto/payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('intents/:id')
  @ApiOperation({ summary: 'Get payment intent status for current buyer' })
  @ApiOkResponse({ type: PaymentIntentResponseDto })
  getIntent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<PaymentIntentResponseDto> {
    return this.paymentsService.getIntentForUser(user.id, id);
  }

  @Post('intents/:id/mock-confirm')
  @Idempotent()
  @ApiOperation({
    summary:
      'Confirm or fail a dev-only mock payment intent (strictly disabled in production)',
  })
  @ApiOkResponse({ type: PaymentIntentResponseDto })
  confirmMock(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: MockConfirmPaymentDto,
  ): Promise<PaymentIntentResponseDto> {
    return this.paymentsService.confirmMockPayment(user.id, id, dto);
  }
}
