declare module 'multer' {
  import type { Request } from 'express';

  export interface MulterFile {
    fieldname: string;
    originalname: string;
    encoding: string;
    mimetype: string;
    size: number;
    destination: string;
    filename: string;
    path: string;
    buffer: Buffer;
  }

  export interface DiskStorageOptions {
    destination?:
      | string
      | ((
          req: Request,
          file: MulterFile,
          callback: (error: Error | null, destination: string) => void,
        ) => void);
    filename?: (
      req: Request,
      file: MulterFile,
      callback: (error: Error | null, filename: string) => void,
    ) => void;
  }

  export interface StorageEngine {
    _handleFile(
      req: Request,
      file: MulterFile,
      callback: (error?: unknown, info?: Partial<MulterFile>) => void,
    ): void;
    _removeFile(
      req: Request,
      file: MulterFile,
      callback: (error: Error | null) => void,
    ): void;
  }

  export function diskStorage(options: DiskStorageOptions): StorageEngine;
  export function memoryStorage(): StorageEngine;
}
