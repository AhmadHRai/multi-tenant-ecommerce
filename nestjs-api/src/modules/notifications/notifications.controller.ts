import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  DeviceTokenResponseDto,
  NotificationBatchResultDto,
  NotificationResponseDto,
  RegisterDeviceDto,
  UnregisterDeviceDto,
  UnregisterDeviceResponseDto,
} from './dto/device-token.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiPaginatedResponse(NotificationResponseDto)
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.notificationsService.findAllForUser(user.id, query);
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.getUnreadCount(user.id);
  }

  @Patch('all/read')
  @ApiOkResponse({ type: NotificationBatchResultDto })
  markAllAsRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @Patch(':id/read')
  @ApiOkResponse({ type: NotificationBatchResultDto })
  markAsRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    if (id === 'all') {
      return this.notificationsService.markAllAsRead(user.id);
    }
    return this.notificationsService.markAsRead(user.id, id);
  }

  @Post('devices')
  @ApiOperation({
    summary: 'Register or refresh a push notification device token',
  })
  @ApiCreatedResponse({ type: DeviceTokenResponseDto })
  registerDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterDeviceDto,
  ) {
    return this.notificationsService.registerDevice(user.id, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('devices/unregister')
  @ApiOperation({ summary: 'Unregister a push device token by request body' })
  @ApiOkResponse({ type: UnregisterDeviceResponseDto })
  unregisterDeviceByBody(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UnregisterDeviceDto,
  ) {
    return this.notificationsService.unregisterDevice(user.id, dto.token);
  }

  @Delete('devices/:token')
  @ApiOperation({ summary: 'Unregister a push device token by path param' })
  @ApiOkResponse({ type: UnregisterDeviceResponseDto })
  unregisterDeviceByParam(
    @CurrentUser() user: AuthenticatedUser,
    @Param('token') token: string,
  ) {
    return this.notificationsService.unregisterDevice(user.id, token);
  }
}
