import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { SuccessMessageResponseDto } from '../../common/dto/common-response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  ChangePasswordDto,
  DeleteAccountDto,
  UpdateMeDto,
  UserMeDto,
} from './dto/me.dto';
import { UsersService } from './users.service';

@ApiTags('Users Self-Service')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('users/me')
export class UsersMeController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated user profile' })
  @ApiOkResponse({ type: UserMeDto })
  getMe(@CurrentUser() actor: AuthenticatedUser): Promise<UserMeDto> {
    return this.usersService.getMe(actor.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Update authenticated user profile' })
  @ApiOkResponse({ type: UserMeDto })
  updateMe(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateMeDto,
  ): Promise<UserMeDto> {
    return this.usersService.updateMe(actor.id, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('change-password')
  @ApiOperation({ summary: 'Change authenticated user password' })
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  changePassword(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<SuccessMessageResponseDto> {
    return this.usersService.changePassword(actor.id, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Delete()
  @ApiOperation({
    summary: 'Delete and anonymize the authenticated user account',
  })
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  deleteMe(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
  ): Promise<SuccessMessageResponseDto> {
    return this.usersService.deleteSelf(actor.id, dto.password);
  }

  @HttpCode(HttpStatus.OK)
  @Post('delete-account')
  @ApiOperation({
    summary:
      'Delete and anonymize the authenticated user account (POST fallback for clients stripping DELETE bodies)',
  })
  @ApiOkResponse({ type: SuccessMessageResponseDto })
  deleteAccountPost(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
  ): Promise<SuccessMessageResponseDto> {
    return this.usersService.deleteSelf(actor.id, dto.password);
  }
}
