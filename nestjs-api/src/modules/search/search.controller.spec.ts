import { Test, TestingModule } from '@nestjs/testing';
import { SearchQueryDto } from './dto/search-query.dto';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

describe('SearchController', () => {
  let controller: SearchController;
  let searchServiceMock: {
    search: jest.Mock;
  };

  beforeEach(async () => {
    searchServiceMock = {
      search: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [{ provide: SearchService, useValue: searchServiceMock }],
    }).compile();

    controller = module.get<SearchController>(SearchController);
  });

  it('delegates search dto and extracts attr_* query parameters', async () => {
    const dto: SearchQueryDto = {
      q: 'headphones',
      minPrice: 50,
      maxPrice: 300,
      inStock: true,
      sort: 'price_asc',
      page: 1,
      limit: 20,
    };
    const expected = {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      facets: { categories: {}, vendors: {}, attributes: {} },
    };
    searchServiceMock.search.mockResolvedValue(expected);

    const res = await controller.search(dto, {
      q: 'headphones',
      attr_color: 'black',
      attr_wireless: 'true',
      unrelated: 'ignored',
    });

    expect(searchServiceMock.search).toHaveBeenCalledWith(dto, {
      color: 'black',
      wireless: 'true',
    });
    expect(res).toEqual(expected);
  });

  it('passes an empty attributes map when no attr_* parameters are present', async () => {
    const dto: SearchQueryDto = { q: 'laptop' };
    searchServiceMock.search.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      facets: { categories: {}, vendors: {}, attributes: {} },
    });

    await controller.search(dto, { q: 'laptop', page: '1' });

    expect(searchServiceMock.search).toHaveBeenCalledWith(dto, {});
  });
});
