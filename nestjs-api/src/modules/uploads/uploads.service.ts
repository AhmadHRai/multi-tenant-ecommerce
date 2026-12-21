import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { MediaStorageService } from './storage.provider';

export interface ProcessedImageResult {
  url: string;
  thumbUrl: string;
  filename: string;
}

export interface MemoryUploadedFile {
  fieldname: string;
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

type DetectedImageFormat = 'jpeg' | 'png' | 'webp';

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/** Sniffs magic bytes to identify JPEG, PNG, or WebP image buffers. */
export function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpeg';
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/** Validates uploaded image magic bytes, generates WebP thumbnails, and persists files via MediaStorageService. */
@Injectable()
export class UploadsService {
  constructor(private readonly storage: MediaStorageService) {}

  async processAndSaveImage(
    file: MemoryUploadedFile,
  ): Promise<ProcessedImageResult> {
    if (!file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }

    const format = detectImageFormat(file.buffer);
    if (!format) {
      throw new BadRequestException(
        'Invalid image signature. Only JPEG, PNG, and WebP files are allowed.',
      );
    }

    const safeField = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '') || 'file';
    const baseName = `${safeField}-${randomUUID()}`;
    const ext =
      format === 'jpeg' ? '.jpg' : format === 'png' ? '.png' : '.webp';
    const mainMime =
      format === 'jpeg'
        ? 'image/jpeg'
        : format === 'png'
          ? 'image/png'
          : 'image/webp';
    const mainFilename = `${baseName}${ext}`;
    const thumbFilename = `${baseName}-thumb.webp`;

    let mainBuffer: Buffer;
    let thumbBuffer: Buffer;
    try {
      const basePipeline = sharp(file.buffer, {
        limitInputPixels: 25_000_000,
      }).rotate();
      if (format === 'jpeg') {
        mainBuffer = await basePipeline.jpeg({ quality: 88 }).toBuffer();
      } else if (format === 'png') {
        mainBuffer = await basePipeline.png({ compressionLevel: 8 }).toBuffer();
      } else {
        mainBuffer = await basePipeline.webp({ quality: 88 }).toBuffer();
      }

      thumbBuffer = await sharp(file.buffer, {
        limitInputPixels: 25_000_000,
      })
        .rotate()
        .resize({ width: 400, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Corrupted or unreadable image file');
    }

    await Promise.all([
      this.storage.putObject(mainFilename, mainBuffer, mainMime),
      this.storage.putObject(thumbFilename, thumbBuffer, 'image/webp'),
    ]);

    return {
      url: `/static/${mainFilename}`,
      thumbUrl: `/static/${thumbFilename}`,
      filename: mainFilename,
    };
  }
}
