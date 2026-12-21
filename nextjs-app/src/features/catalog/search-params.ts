import {
  parseAsBoolean,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs/server';

export const CATALOG_SORT_OPTIONS = [
  'relevance',
  'newest',
  'price_asc',
  'price_desc',
  'rating',
] as const;

export type CatalogSortOption = (typeof CATALOG_SORT_OPTIONS)[number];

export const catalogSearchParsers = {
  q: parseAsString.withDefault(''),
  category: parseAsString.withDefault(''),
  vendor: parseAsString.withDefault(''),
  minPrice: parseAsFloat,
  maxPrice: parseAsFloat,
  minRating: parseAsInteger,
  inStock: parseAsBoolean.withDefault(false),
  sort: parseAsStringLiteral(CATALOG_SORT_OPTIONS).withDefault('relevance'),
  page: parseAsInteger.withDefault(1),
};
