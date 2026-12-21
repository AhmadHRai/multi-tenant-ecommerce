import { Injectable, Logger } from '@nestjs/common';
import { createHash, createHmac } from 'crypto';
import { mkdir, readFile, stat, unlink, writeFile } from 'fs/promises';
import { isAbsolute, join, resolve } from 'path';
import { getStorageEnv } from '../../common/config/env.schema';

export interface StoredObject {
  body: Buffer;
  contentType: string;
}

export interface StorageProvider {
  readonly driver: 'local' | 's3';
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
  getObject(key: string): Promise<StoredObject | null>;
  deleteObject(key: string): Promise<void>;
}

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function mimeFromKey(key: string): string {
  const lower = key.toLowerCase();
  for (const [ext, mime] of Object.entries(MIME_BY_EXT)) {
    if (lower.endsWith(ext)) return mime;
  }
  return 'application/octet-stream';
}

function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

/**
 * Pluggable self-hosted media storage provider:
 * - `local`: stores directly on the VPS SSD (`STORAGE_LOCAL_DIR`, default `./uploads`)
 * - `s3`: talks to any self-hosted S3-compatible server (Garage, MinIO, RustFS) via SigV4
 */
@Injectable()
export class MediaStorageService implements StorageProvider {
  private readonly logger = new Logger(MediaStorageService.name);

  get driver(): 'local' | 's3' {
    return getStorageEnv().driver;
  }

  private getLocalBaseDir(): string {
    const raw = getStorageEnv().localDir;
    return isAbsolute(raw) ? raw : resolve(process.cwd(), raw);
  }

  async putObject(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void> {
    if (this.driver === 's3') {
      await this.s3Request('PUT', key, body, contentType);
      return;
    }
    const baseDir = this.getLocalBaseDir();
    await mkdir(baseDir, { recursive: true });
    await writeFile(join(baseDir, key), body);
  }

  async getObject(key: string): Promise<StoredObject | null> {
    if (this.driver === 's3') {
      const res = await this.s3Request('GET', key);
      if (res.status === 404) return null;
      if (!res.ok) {
        throw new Error(`S3 GET ${key} failed with status ${res.status}`);
      }
      const arrBuf = await res.arrayBuffer();
      return {
        body: Buffer.from(arrBuf),
        contentType: res.headers.get('content-type') || mimeFromKey(key),
      };
    }

    const filePath = join(this.getLocalBaseDir(), key);
    try {
      const info = await stat(filePath);
      if (!info.isFile()) return null;
      const body = await readFile(filePath);
      return { body, contentType: mimeFromKey(key) };
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    if (this.driver === 's3') {
      await this.s3Request('DELETE', key);
      return;
    }
    try {
      await unlink(join(this.getLocalBaseDir(), key));
    } catch {
      // Ignore already-deleted files
    }
  }

  private async s3Request(
    method: 'GET' | 'PUT' | 'DELETE',
    key: string,
    body?: Buffer,
    contentType?: string,
  ): Promise<Response> {
    const cfg = getStorageEnv();
    if (
      !cfg.s3Endpoint ||
      !cfg.s3Bucket ||
      !cfg.s3AccessKey ||
      !cfg.s3SecretKey
    ) {
      throw new Error(
        'STORAGE_DRIVER=s3 requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, and S3_SECRET_KEY',
      );
    }

    const endpoint = new URL(cfg.s3Endpoint);
    const encodedKey = key
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const pathname = cfg.s3ForcePathStyle
      ? `/${cfg.s3Bucket}/${encodedKey}`
      : `/${encodedKey}`;
    const host = cfg.s3ForcePathStyle
      ? endpoint.host
      : `${cfg.s3Bucket}.${endpoint.host}`;
    const url = `${endpoint.protocol}//${host}${pathname}`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(body ?? '');

    const headersToSign: Record<string, string> = {
      host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };
    if (contentType) {
      headersToSign['content-type'] = contentType;
    }

    const sortedHeaderKeys = Object.keys(headersToSign).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map((k) => `${k}:${headersToSign[k]}\n`)
      .join('');
    const signedHeaders = sortedHeaderKeys.join(';');
    const canonicalRequest = [
      method,
      pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${cfg.s3Region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${cfg.s3SecretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, cfg.s3Region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning)
      .update(stringToSign)
      .digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.s3AccessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    this.logger.debug(`S3 ${method} ${pathname}`);
    return fetch(url, {
      method,
      headers: {
        ...headersToSign,
        Authorization: authorization,
      },
      body: body ? new Uint8Array(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
  }
}
