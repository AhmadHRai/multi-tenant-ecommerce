import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DevicePlatform } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  MessageResponseDto,
  SuccessMessageResponseDto,
  SuccessResponseDto,
} from '../../common/dto/common-response.dto';
import {
  ApiPaginatedResponse,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt.guard';
import { AuthService, SessionMetadata } from './auth.service';
import {
  AuthSessionDto,
  AuthSessionResponseDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutAllDto,
  LogoutAllResponseDto,
  LogoutDto,
  RefreshResponseDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyTokenDto,
  VerifyTokenResponseDto,
} from './dto/auth.dto';

function parsePlatformHeader(
  raw: string | undefined,
): DevicePlatform | undefined {
  if (raw === 'ios' || raw === 'android' || raw === 'web') {
    return raw;
  }
  return undefined;
}

function buildSessionMeta(
  req: Request,
  dto?: { deviceName?: string; platform?: DevicePlatform; appVersion?: string },
): SessionMetadata {
  const headerDevice =
    typeof req.headers['x-device-name'] === 'string'
      ? req.headers['x-device-name']
      : undefined;
  const headerPlatform =
    typeof req.headers['x-platform'] === 'string'
      ? parsePlatformHeader(req.headers['x-platform'])
      : undefined;
  const headerAppVersion =
    typeof req.headers['x-app-version'] === 'string'
      ? req.headers['x-app-version']
      : undefined;
  const userAgent =
    typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent']
      : undefined;

  return {
    deviceName: dto?.deviceName ?? headerDevice,
    platform: dto?.platform ?? headerPlatform,
    appVersion: dto?.appVersion ?? headerAppVersion,
    ipAddress: req.ip,
    userAgent,
  };
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @Post('login')
  @ApiOperation({
    summary: 'Authenticate with email/password and issue session',
  })
  @ApiHeader({
    name: 'x-guest-id',
    required: false,
    description: 'Optional guest cart identifier to merge on login/register',
  })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  login(
    @Body() signInDto: LoginDto,
    @Req() req: Request,
    @Headers('x-guest-id') guestId?: string,
  ) {
    return this.authService.login(
      signInDto.email,
      signInDto.password,
      guestId,
      buildSessionMeta(req, signInDto),
    );
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new buyer account and issue session' })
  @ApiHeader({
    name: 'x-guest-id',
    required: false,
    description: 'Optional guest cart identifier to merge on login/register',
  })
  @ApiCreatedResponse({ type: AuthSessionResponseDto })
  register(
    @Body() signUpDto: RegisterDto,
    @Req() req: Request,
    @Headers('x-guest-id') guestId?: string,
  ) {
    return this.authService.register(
      signUpDto,
      guestId,
      buildSessionMeta(req, signUpDto),
    );
  }

  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Post('refresh')
  @ApiOperation({
    summary: 'Rotate refresh token and issue fresh access token',
  })
  @ApiOkResponse({ type: RefreshResponseDto })
  refresh(@Body() body: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(body.refresh_token, buildSessionMeta(req));
  }

  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalJwtAuthGuard)
  @Post('logout')
  @ApiOperation({ summary: 'Revoke a single refresh session' })
  @ApiOkResponse({ type: SuccessResponseDto })
  logout(@Body() body: LogoutDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.authService.logout(body.refresh_token, user?.id);
  }

  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('bearer')
  @UseGuards(JwtAuthGuard)
  @Post('logout-all')
  @ApiOperation({ summary: 'Revoke all active refresh sessions for user' })
  @ApiOkResponse({ type: LogoutAllResponseDto })
  logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: LogoutAllDto,
  ) {
    return this.authService.logoutAll(user.id, body.unregisterDevices ?? false);
  }

  @ApiBearerAuth('bearer')
  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  @ApiOperation({ summary: 'List active sessions for current user' })
  @ApiPaginatedResponse(AuthSessionDto)
  listSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.authService.listSessions(user.id, query);
  }

  @ApiBearerAuth('bearer')
  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Revoke a specific owned session' })
  @ApiOkResponse({ type: SuccessResponseDto })
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.authService.revokeSession(user.id, id);
  }

  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request a password reset email' })
  @ApiOkResponse({ type: MessageResponseDto })
  forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body.email);
  }

  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password using a single-use reset token' })
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body.token, body.newPassword);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify')
  @ApiOkResponse({ type: VerifyTokenResponseDto })
  verify(@Body() body: VerifyTokenDto) {
    return this.authService.verify(body.token);
  }
}
