import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { StaticMediaController } from './static-media.controller';
import { MediaStorageService } from './storage.provider';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Module({
  imports: [
    MulterModule.register({
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  ],
  controllers: [UploadsController, StaticMediaController],
  providers: [MediaStorageService, UploadsService],
  exports: [MediaStorageService, UploadsService],
})
export class UploadsModule {}
