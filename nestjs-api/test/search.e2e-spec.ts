import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

interface FacetsResponse {
  categories: Record<string, number>;
  vendors: Record<string, number>;
  attributes: Record<string, Record<string, number>>;
}
interface SearchResponse {
  data: unknown[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  facets: FacetsResponse;
}

describe('SearchModule (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should return paginated products and facets', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/search')
      .query({ q: 'Basic' })
      .expect(200);

    const body = res.body as SearchResponse;
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.meta).toBeDefined();
    expect(typeof body.meta.total).toBe('number');
    expect(body.facets).toBeDefined();
  });

  it('should handle complex filtering and sorting', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/search')
      .query({ minPrice: 10, maxPrice: 1000, sort: 'price_asc' })
      .expect(200);

    const body = res.body as SearchResponse;
    expect(Array.isArray(body.data)).toBe(true);
  });
});
