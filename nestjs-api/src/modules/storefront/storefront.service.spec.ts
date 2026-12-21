import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StoreSectionType } from '@prisma/client';
import { StorefrontService } from './storefront.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { IN_STOCK_PRODUCT_WHERE } from '../../common/prisma/product-filters';

describe('StorefrontService', () => {
  let service: StorefrontService;
  let prismaMock: {
    storeSection: {
      count: jest.Mock;
      aggregate: jest.Mock;
      create: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
    product: {
      findMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      storeSection: {
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _max: { order: 0 } }),
        create: jest
          .fn()
          .mockImplementation(
            ({ data }: { data: Record<string, unknown> }) => ({
              id: 'sec-1',
              ...data,
            }),
          ),
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest
          .fn()
          .mockImplementation(
            ({ data }: { data: Record<string, unknown> }) => ({
              id: 'sec-1',
              ...data,
            }),
          ),
      },
      product: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorefrontService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<StorefrontService>(StorefrontService);
  });

  it('rejects out-of-stock products when creating hot_deals section', async () => {
    prismaMock.product.findMany.mockResolvedValueOnce([
      {
        id: 'prod-1',
        title: 'Sold Out Jacket',
        status: 'published',
        variants: [{ trackInventory: true, stock: 0 }],
      },
    ]);

    await expect(
      service.createSection('vendor-1', {
        type: StoreSectionType.hot_deals,
        title: 'Hot Deals',
        config: {
          productIds: ['prod-1'],
          layout: 'grid-4',
          badgeText: 'HOT',
          badgeColor: '#000',
          badgeTextColor: '#fff',
          showPrices: true,
          showRatings: true,
        },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prismaMock.storeSection.create).not.toHaveBeenCalled();
  });

  it('rejects out-of-stock products when updating product_shelf section', async () => {
    prismaMock.storeSection.findUnique.mockResolvedValueOnce({
      id: 'sec-1',
      vendorId: 'vendor-1',
      type: StoreSectionType.product_shelf,
      title: 'Featured',
      isVisible: true,
      config: {},
    });
    prismaMock.product.findMany.mockResolvedValueOnce([
      {
        id: 'prod-2',
        title: 'Empty Mug',
        status: 'published',
        variants: [{ trackInventory: true, stock: 0 }],
      },
    ]);

    await expect(
      service.updateSection('vendor-1', 'sec-1', {
        config: {
          productIds: ['prod-2'],
          layout: 'grid-4',
          showPrices: true,
          showRatings: true,
          showAddToCart: true,
        },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prismaMock.storeSection.update).not.toHaveBeenCalled();
  });

  it('allows untracked-inventory products in hot_deals section', async () => {
    prismaMock.product.findMany.mockResolvedValueOnce([
      {
        id: 'prod-3',
        title: 'Digital Pass',
        status: 'published',
        variants: [{ trackInventory: false, stock: 0 }],
      },
    ]);

    const created = await service.createSection('vendor-1', {
      type: StoreSectionType.hot_deals,
      title: 'Hot Deals',
      config: {
        productIds: ['prod-3'],
        layout: 'grid-4',
        badgeText: 'HOT',
        badgeColor: '#000',
        badgeTextColor: '#fff',
        showPrices: true,
        showRatings: true,
      },
    });

    expect(created).toBeDefined();
    expect(prismaMock.storeSection.create).toHaveBeenCalledTimes(1);
  });

  it('filters out-of-stock products when serving public storefront sections', async () => {
    prismaMock.storeSection.findMany.mockResolvedValueOnce([
      {
        id: 'sec-hot',
        type: StoreSectionType.hot_deals,
        config: { productIds: ['prod-1'] },
      },
    ]);

    await service.getVendorSections('vendor-1', false);

    const calls = prismaMock.product.findMany.mock.calls as unknown as Array<
      [{ where: Record<string, unknown> }]
    >;
    const callArg = calls[0]?.[0];
    expect(callArg).toBeDefined();
    expect(callArg!.where).toMatchObject({
      status: 'published',
      ...IN_STOCK_PRODUCT_WHERE,
    });
  });
});
