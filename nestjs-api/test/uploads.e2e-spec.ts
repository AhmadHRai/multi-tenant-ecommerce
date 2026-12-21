import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

interface UploadResponse {
  url: string;
  thumbUrl: string;
  filename: string;
}

describe('Uploads Module (e2e)', () => {
  let app: INestApplication<App>;
  let buyerToken: string;
  const uploadedFiles: string[] = [];
  const testDir = __dirname;
  const validFilePath = path.join(testDir, 'test-image.png');
  const spoofedFilePath = path.join(testDir, 'spoofed-image.png');
  const invalidFilePath = path.join(testDir, 'test-file.txt');

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const validPng = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 20, g: 120, b: 220 },
      },
    })
      .png()
      .toBuffer();

    fs.writeFileSync(validFilePath, validPng);
    fs.writeFileSync(spoofedFilePath, 'not-a-real-png-magic-bytes');
    fs.writeFileSync(invalidFilePath, 'text data');

    const loginRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'buyer@example.local', password: 'Buyer1234!' })
      .expect(200);
    buyerToken = (loginRes.body as { access_token: string }).access_token;
  });

  afterAll(async () => {
    for (const filename of uploadedFiles) {
      const filePath = path.join(__dirname, '..', 'uploads', filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      const base = filename.replace(/\.[^.]+$/, '');
      const thumbPath = path.join(
        __dirname,
        '..',
        'uploads',
        `${base}-thumb.webp`,
      );
      if (fs.existsSync(thumbPath)) {
        fs.unlinkSync(thumbPath);
      }
    }

    if (fs.existsSync(validFilePath)) fs.unlinkSync(validFilePath);
    if (fs.existsSync(spoofedFilePath)) fs.unlinkSync(spoofedFilePath);
    if (fs.existsSync(invalidFilePath)) fs.unlinkSync(invalidFilePath);

    await app.close();
  });

  describe('POST /v1/uploads', () => {
    it('should require authentication', async () => {
      await request(app.getHttpServer()).post('/v1/uploads').expect(401);
    });

    it('should reject a non-image file', async () => {
      await request(app.getHttpServer())
        .post('/v1/uploads')
        .set('Authorization', `Bearer ${buyerToken}`)
        .attach('file', invalidFilePath)
        .expect(400);
    });

    it('should reject a spoofed image with invalid magic bytes', async () => {
      await request(app.getHttpServer())
        .post('/v1/uploads')
        .set('Authorization', `Bearer ${buyerToken}`)
        .attach('file', spoofedFilePath)
        .expect(400);
    });

    it('should upload a valid image file and generate thumbnail', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/uploads')
        .set('Authorization', `Bearer ${buyerToken}`)
        .attach('file', validFilePath)
        .expect(201);

      const body = res.body as UploadResponse;
      expect(body.url).toMatch(/^\/static\/file-.*\.png$/);
      expect(body.thumbUrl).toMatch(/^\/static\/file-.*-thumb\.webp$/);
      expect(body.filename).toBeDefined();

      uploadedFiles.push(body.filename);
    });
  });

  describe('POST /v1/uploads/multiple', () => {
    it('should reject if one file is invalid', async () => {
      await request(app.getHttpServer())
        .post('/v1/uploads/multiple')
        .set('Authorization', `Bearer ${buyerToken}`)
        .attach('files', validFilePath)
        .attach('files', invalidFilePath)
        .expect(400);
    });

    it('should upload multiple valid images', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/uploads/multiple')
        .set('Authorization', `Bearer ${buyerToken}`)
        .attach('files', validFilePath)
        .attach('files', validFilePath)
        .expect(201);

      const body = res.body as UploadResponse[];
      expect(Array.isArray(body)).toBe(true);
      expect(body.length).toBe(2);

      body.forEach((file) => {
        expect(file.url).toBeDefined();
        expect(file.thumbUrl).toBeDefined();
        expect(file.filename).toBeDefined();
        uploadedFiles.push(file.filename);
      });
    });
  });
});
