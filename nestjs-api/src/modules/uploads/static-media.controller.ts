import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { MediaStorageService } from './storage.provider';

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

/**
 * Serves uploaded media from the configured `MediaStorageService` (`local` VPS SSD or self-hosted `s3`).
 */
@ApiExcludeController()
@Controller({ path: 'static', version: VERSION_NEUTRAL })
export class StaticMediaController {
  constructor(private readonly storage: MediaStorageService) {}

  @Get(':filename')
  async serveFile(
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    if (
      !filename ||
      filename === '.' ||
      filename === '..' ||
      !SAFE_FILENAME_RE.test(filename)
    ) {
      throw new BadRequestException('Invalid media filename');
    }

    const obj = await this.storage.getObject(filename);
    if (!obj) {
      throw new NotFoundException('Media file not found');
    }

    res.setHeader('Content-Type', obj.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(obj.body);
  }
}
