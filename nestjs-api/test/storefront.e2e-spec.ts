import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { StoreSectionType } from '@prisma/client';

describe('Storefront Customization (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let vendorOwnerToken: string;
  let vendorId: string;
  let sectionId1: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    // Login as buyer
    await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'buyer@example.local', password: 'Buyer1234!' });

    // Login as vendor owner
    const vendorRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'vendor@example.local', password: 'Vendor1234!' });
    vendorOwnerToken = (vendorRes.body as { access_token: string })
      .access_token;

    const vendor = await prisma.vendor.findUnique({
      where: { slug: 'demo-store' },
    });
    vendorId = vendor!.id;

    // cleanup existing sections for this vendor just in case
    await prisma.storeSection.deleteMany({ where: { vendorId } });
  });

  afterAll(async () => {
    if (vendorId && prisma) {
      await prisma.storeSection.deleteMany({ where: { vendorId } });
    }
    await app.close();
  });

  describe('PATCH /v1/vendors/:vendorId/theme', () => {
    it('valid theme name succeeds and rejects unknown keys', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/theme`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          themeName: 'catppuccin',
          mode: 'dark',
          unknownKey: 'should-be-rejected',
        })
        .expect(400);

      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/theme`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          themeName: 'catppuccin',
          mode: 'dark',
          announcementBar: {
            enabled: true,
            text: 'Hello',
            backgroundColor: '#000',
            textColor: '#fff',
          },
        })
        .expect(200);

      const dbVendor = await prisma.vendor.findUnique({
        where: { id: vendorId },
      });
      const theme = dbVendor!.theme as Record<string, unknown>;
      expect(theme.themeName).toBe('catppuccin');
      expect(theme.mode).toBe('dark');
      expect(theme.unknownKey).toBeUndefined();
    });

    it('invalid theme name returns 400', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/theme`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({ themeName: 'invalid-theme', mode: 'light' })
        .expect(400);
    });
  });

  describe('POST /vendors/:vendorId/sections', () => {
    it('valid config creates section', async () => {
      const res = await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/sections`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          type: StoreSectionType.hero,
          title: 'My Hero',
          isVisible: true,
          config: {
            layout: 'centered',
            backgroundType: 'color',
            title: 'Welcome',
          },
        })
        .expect(201);

      const responseBody = res.body as { id: string };
      sectionId1 = responseBody.id;
      expect(sectionId1).toBeDefined();
    });

    it('invalid config returns 400', async () => {
      await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/sections`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          type: StoreSectionType.hero,
          config: {
            title: 'Welcome', // missing layout, backgroundType
          },
        })
        .expect(400); // 400 from ValidationPipe
    });

    it('16th section returns 400', async () => {
      // create 14 more sections
      for (let i = 0; i < 14; i++) {
        await request(app.getHttpServer())
          .post(`/v1/vendors/${vendorId}/sections`)
          .set('Authorization', `Bearer ${vendorOwnerToken}`)
          .set('x-vendor-id', vendorId)
          .send({
            type: StoreSectionType.rich_text,
            config: {
              content: 'test',
              alignment: 'left',
              background: 'white',
              maxWidth: 'normal',
            },
          })
          .expect(201);
      }

      // try creating 16th
      await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/sections`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          type: StoreSectionType.rich_text,
          config: {
            content: 'test',
            alignment: 'left',
            background: 'white',
            maxWidth: 'normal',
          },
        })
        .expect(400);
    });
  });

  describe('GET /vendors/:vendorId/sections', () => {
    it('public request returns only visible sections', async () => {
      // Set one section to hidden
      await prisma.storeSection.update({
        where: { id: sectionId1 },
        data: { isVisible: false },
      });

      const res = await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/sections`)
        .expect(200);

      const sections = res.body as Array<{ id: string; isVisible: boolean }>;
      expect(sections.every((s) => s.isVisible === true)).toBeTruthy();
      expect(sections.find((s) => s.id === sectionId1)).toBeUndefined();
    });

    it('owner request returns all', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/sections`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(200);

      const sections = res.body as Array<{ id: string; isVisible: boolean }>;
      const hiddenSection = sections.find((s) => s.id === sectionId1);
      expect(hiddenSection).toBeDefined();
      expect(hiddenSection!.isVisible).toBe(false);
    });

    it('batched product resolution: confirm only one DB call for productIds', async () => {
      // mock a product in the db
      const product = await prisma.product.findFirst({ where: { vendorId } });
      const pId = product ? product.id : 'c00000000000000000000000'; // valid cuid if none found

      if (product) {
        await prisma.storeSection.create({
          data: {
            vendorId,
            type: StoreSectionType.product_shelf,
            order: 99,
            config: {
              productIds: [pId],
              layout: 'carousel',
              showPrices: true,
              showRatings: true,
              showAddToCart: true,
            },
          },
        });

        await prisma.storeSection.create({
          data: {
            vendorId,
            type: StoreSectionType.product_shelf,
            order: 100,
            config: {
              productIds: [pId],
              layout: 'carousel',
              showPrices: true,
              showRatings: true,
              showAddToCart: true,
            },
          },
        });
      }

      const spy = jest.spyOn(prisma.product, 'findMany');
      await request(app.getHttpServer())
        .get(`/v1/vendors/${vendorId}/sections`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(200);

      expect(spy).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });
  });

  describe('PATCH /vendors/:vendorId/sections/:sectionId', () => {
    it('valid update succeeds', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/sections/${sectionId1}`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          isVisible: true,
          config: {
            layout: 'left-aligned',
            backgroundType: 'color',
            title: 'Updated',
          },
        })
        .expect(200);
    });

    it('type-change attempt returns 400', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/sections/${sectionId1}`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          type: StoreSectionType.product_shelf,
        })
        .expect(400);
    });
  });

  describe('POST /vendors/:vendorId/sections/reorder', () => {
    let allIds: string[];
    beforeAll(async () => {
      const sections = await prisma.storeSection.findMany({
        where: { vendorId },
        select: { id: true },
        orderBy: { order: 'asc' },
      });
      allIds = sections.map((s) => s.id);
    });

    it('correct array succeeds', async () => {
      const reversed = [...allIds].reverse();
      await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/sections/reorder`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({ sectionIds: reversed })
        .expect(201);
    });

    it('mismatched IDs return 400', async () => {
      await request(app.getHttpServer())
        .post(`/v1/vendors/${vendorId}/sections/reorder`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({ sectionIds: allIds.slice(0, 1) })
        .expect(400);
    });
  });

  describe('DELETE /vendors/:vendorId/sections/:sectionId', () => {
    it('deletes and re-normalizes order', async () => {
      await request(app.getHttpServer())
        .delete(`/v1/vendors/${vendorId}/sections/${sectionId1}`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .expect(200);

      const sections = await prisma.storeSection.findMany({
        where: { vendorId },
        orderBy: { order: 'asc' },
      });
      // should have no gaps
      for (let i = 0; i < sections.length; i++) {
        expect(sections[i]?.order).toBe(i);
      }
    });
  });

  describe('PATCH /vendors/:vendorId/social-links', () => {
    it('valid URLs accepted', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/social-links`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          instagram: 'https://instagram.com/myvendor',
        })
        .expect(200);
    });

    it('invalid domain rejected', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/vendors/${vendorId}/social-links`)
        .set('Authorization', `Bearer ${vendorOwnerToken}`)
        .set('x-vendor-id', vendorId)
        .send({
          instagram: 'https://twitter.com/wrongdomain',
        })
        .expect(400);
    });
  });
});
