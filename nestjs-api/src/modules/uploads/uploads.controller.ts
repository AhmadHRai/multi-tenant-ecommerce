import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { type MemoryUploadedFile, UploadsService } from './uploads.service';

export class UploadedImageDto {
  @ApiProperty({ example: '/static/file-1234.jpg' })
  url: string;

  @ApiProperty({ example: '/static/file-1234-thumb.webp' })
  thumbUrl: string;

  @ApiProperty({ example: 'file-1234.jpg' })
  filename: string;
}

const storage = memoryStorage();
const limits = { fileSize: 5 * 1024 * 1024 };

const fileFilter = (
  _req: Request,
  file: { mimetype: string },
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/i)) {
    return cb(new BadRequestException('Only image files are allowed!'), false);
  }
  cb(null, true);
};

@ApiTags('Uploads')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a single validated image with thumbnail' })
  @ApiCreatedResponse({ type: UploadedImageDto })
  @UseInterceptors(FileInterceptor('file', { storage, fileFilter, limits }))
  uploadFile(
    @UploadedFile() file: MemoryUploadedFile | undefined,
  ): Promise<UploadedImageDto> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    return this.uploadsService.processAndSaveImage(file);
  }

  @Post('multiple')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload up to 10 validated images with thumbnails' })
  @ApiCreatedResponse({ type: [UploadedImageDto] })
  @UseInterceptors(
    FilesInterceptor('files', 10, { storage, fileFilter, limits }),
  )
  async uploadMultipleFiles(
    @UploadedFiles() files: Array<MemoryUploadedFile> | undefined,
  ): Promise<UploadedImageDto[]> {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files uploaded');
    }
    return Promise.all(
      files.map((file) => this.uploadsService.processAndSaveImage(file)),
    );
  }
}
