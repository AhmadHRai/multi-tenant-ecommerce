import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import {
  unwrapPaginatedEnvelope,
  unwrapPaginatedList,
} from '@/shared/http/paged';
import type { CategoryNode, VendorProduct } from '@/features/erp/catalog/types';

export async function fetchVendorProducts(
  vendorId: string
): Promise<readonly VendorProduct[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/products',
      {
        params: { path: { vendorId }, query: { limit: 100 } },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<VendorProduct>(data);
  } catch {
    return [];
  }
}

export async function fetchVendorProduct(
  vendorId: string,
  productId: string
): Promise<VendorProduct | null> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/products/{id}',
      {
        params: { path: { vendorId, id: productId } },
      }
    );
    if (!response.ok || !data) return null;
    return data as unknown as VendorProduct;
  } catch {
    return null;
  }
}

export async function fetchCategoryTree(): Promise<readonly CategoryNode[]> {
  try {
    const client = await createServerApiClient({ skipCookies: true });
    const { data, response } = await client.GET('/v1/categories');
    if (!response.ok || !data) return [];
    const raw = data as unknown;
    return Array.isArray(raw) ? (raw as CategoryNode[]) : [];
  } catch {
    return [];
  }
}

export async function fetchAttributeDefinitions(): Promise<readonly string[]> {
  try {
    const client = await createServerApiClient({ skipCookies: true });
    const { data, response } = await client.GET('/v1/attributes', {
      params: { query: { limit: 100 } },
    });
    if (!response.ok || !data) return [];
    const items = unwrapPaginatedEnvelope(data).data;
    return items
      .map((entry) => {
        if (typeof entry === 'object' && entry !== null && 'name' in entry) {
          const name = (entry as { name?: unknown }).name;
          return typeof name === 'string' ? name.trim() : '';
        }
        return '';
      })
      .filter((name) => name.length > 0);
  } catch {
    return [];
  }
}
