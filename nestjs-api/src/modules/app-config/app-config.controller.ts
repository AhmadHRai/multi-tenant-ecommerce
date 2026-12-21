import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppConfigService } from './app-config.service';
import { AppConfigQueryDto, AppConfigResponseDto } from './dto/app-config.dto';

@ApiTags('App Config')
@Controller('app')
export class AppConfigController {
  constructor(private readonly appConfigService: AppConfigService) {}

  @Get('config')
  @ApiOperation({
    summary: 'Get mobile app version requirements, maintenance & feature flags',
  })
  @ApiOkResponse({ type: AppConfigResponseDto })
  getConfig(@Query() query: AppConfigQueryDto): AppConfigResponseDto {
    return this.appConfigService.getConfig(
      query.platform ?? 'ios',
      query.currentVersion,
    );
  }
}
