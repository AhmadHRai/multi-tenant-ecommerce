import {
  Controller,
  Get,
  Query,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { ProductResponseDto } from '../products/dto/product-response.dto';
import { SearchQueryDto } from './dto/search-query.dto';
import { SearchService } from './search.service';

@ApiTags('Search')
@ApiExtraModels(PaginationMetaDto, ProductResponseDto)
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['data', 'meta', 'facets'],
      properties: {
        data: {
          type: 'array',
          items: { $ref: getSchemaPath(ProductResponseDto) },
        },
        meta: { $ref: getSchemaPath(PaginationMetaDto) },
        facets: {
          type: 'object',
          properties: {
            categories: {
              type: 'object',
              additionalProperties: { type: 'number' },
            },
            vendors: {
              type: 'object',
              additionalProperties: { type: 'number' },
            },
            attributes: {
              type: 'object',
              additionalProperties: {
                type: 'object',
                additionalProperties: { type: 'number' },
              },
            },
          },
        },
      },
    },
  })
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
    }),
  )
  search(
    @Query() dto: SearchQueryDto,
    @Query() allQueries: Record<string, string>,
  ) {
    const attributesParams: Record<string, string> = {};
    for (const [key, value] of Object.entries(allQueries)) {
      if (key.startsWith('attr_') && typeof value === 'string') {
        const attrKey = key.replace('attr_', '');
        attributesParams[attrKey] = value;
      }
    }

    return this.searchService.search(dto, attributesParams);
  }
}
