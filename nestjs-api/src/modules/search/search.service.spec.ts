import { Test, TestingModule } from '@nestjs/testing';
import { SearchService } from './search.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { IN_STOCK_VARIANT_WHERE } from '../../common/prisma/product-filters';

describe('SearchService', () => {
  let service: SearchService;
  let prismaMock: {
    product: { findMany: jest.Mock; count: jest.Mock; groupBy: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prismaMock = {
      product: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<SearchService>(SearchService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('enforces in-stock filter for featured collection even when inStock is omitted', async () => {
    await service.search({ collection: 'featured' }, {});

    const calls = prismaMock.product.findMany.mock.calls as unknown as Array<
      [{ where: Record<string, unknown>; orderBy: unknown }]
    >;
    const callArg = calls[0]?.[0];
    expect(callArg).toBeDefined();
    expect(callArg!.where).toMatchObject({
      status: 'published',
      variants: { some: IN_STOCK_VARIANT_WHERE },
    });
    expect(callArg!.orderBy).toEqual([
      { avgRating: 'desc' },
      { reviewCount: 'desc' },
      { createdAt: 'desc' },
    ]);
  });

  it('enforces in-stock and discounted variant check for hot_deals collection', async () => {
    prismaMock.$queryRaw.mockResolvedValueOnce([{ id: 'prod-1' }]);

    await service.search({ collection: 'hot_deals', inStock: false }, {});

    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
    const calls = prismaMock.product.findMany.mock.calls as unknown as Array<
      [{ where: Record<string, unknown> }]
    >;
    const callArg = calls[0]?.[0];
    expect(callArg).toBeDefined();
    expect(callArg!.where).toMatchObject({
      status: 'published',
      id: { in: ['prod-1'] },
      variants: { some: IN_STOCK_VARIANT_WHERE },
    });
  });

  it('treats trackInventory: false as in-stock when inStock=true', async () => {
    await service.search({ inStock: true }, {});

    const calls = prismaMock.product.findMany.mock.calls as unknown as Array<
      [{ where: Record<string, unknown> }]
    >;
    const callArg = calls[0]?.[0];
    expect(callArg).toBeDefined();
    expect(callArg!.where).toMatchObject({
      variants: { some: IN_STOCK_VARIANT_WHERE },
    });
  });
});
