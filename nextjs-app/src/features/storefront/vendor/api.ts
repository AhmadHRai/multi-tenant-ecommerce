import 'server-only';

import { cache } from 'react';

import { fetchCategoryTree, searchCatalog } from '@/features/catalog/api';
import type { CategoryNode } from '@/features/catalog/types';
import type {
  ResolvedStoreSection,
  VendorDetail,
  VendorHeaderCategory,
} from '@/features/storefront/vendor/types';
import { createServerApiClient } from '@/shared/api/client';

function isVendorDetail(value: unknown): value is VendorDetail {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.slug === 'string' &&
    typeof v.name === 'string' &&
    typeof v.status === 'string'
  );
}

function isResolvedStoreSection(value: unknown): value is ResolvedStoreSection {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.id === 'string' &&
    typeof s.type === 'string' &&
    typeof s.config === 'object' &&
    s.config !== null
  );
}

/**
 * Resolves a vendor by slug server-side via `GET /vendors/{slug}`.
 * Returns `null` if not found.
 */
export const fetchVendorBySlug = cache(
  async (slug: string): Promise<VendorDetail | null> => {
    try {
      const client = await createServerApiClient({ skipCookies: true });
      const { data, error } = await client.GET('/v1/vendors/{slug}', {
        params: { path: { slug } },
      });
      if (error || !isVendorDetail(data)) return null;
      return data;
    } catch {
      return null;
    }
  }
);

/**
 * Fetches public visible `StoreSection`s for a vendor via `GET /vendors/{vendorId}/sections`.
 * Uses `skipCookies: true` so the public storefront only receives `isVisible === true` sections.
 */
export const fetchVendorPublicSections = cache(
  async (vendorId: string): Promise<readonly ResolvedStoreSection[]> => {
    try {
      const client = await createServerApiClient({ skipCookies: true });
      const { data, error } = await client.GET('/v1/vendors/{vendorId}/sections', {
        params: { path: { vendorId } },
      });
      if (error || !Array.isArray(data)) return [];
      return (data as readonly unknown[]).filter(isResolvedStoreSection);
    } catch {
      return [];
    }
  }
);

function collectCategoryNodes(
  nodes: readonly CategoryNode[],
  map: Map<string, CategoryNode>
): void {
  for (const node of nodes) {
    map.set(node.id, node);
    map.set(node.slug, node);
    if (node.children.length > 0) {
      collectCategoryNodes(node.children, map);
    }
  }
}

/**
 * Returns only categories that contain at least one published product from this vendor,
 * along with their product counts for the Vendor Categories dropdown.
 */
export const fetchVendorCategories = cache(
  async (vendorId: string): Promise<readonly VendorHeaderCategory[]> => {
    const [searchResult, categoryTree] = await Promise.all([
      searchCatalog({ vendorId, limit: 1 }),
      fetchCategoryTree(),
    ]);

    const facetCounts = searchResult.facets.categories;
    const categoryLookup = new Map<string, CategoryNode>();
    collectCategoryNodes(categoryTree, categoryLookup);

    const seenIds = new Set<string>();
    const categories: VendorHeaderCategory[] = [];

    for (const [key, count] of Object.entries(facetCounts)) {
      if (count <= 0) continue;
      const node = categoryLookup.get(key);
      if (!node || seenIds.has(node.id)) continue;
      seenIds.add(node.id);
      categories.push({
        id: node.id,
        name: node.name,
        slug: node.slug,
        count,
      });
    }

    return categories.sort((a, b) => b.count - a.count);
  }
);
