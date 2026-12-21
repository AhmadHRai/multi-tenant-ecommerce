import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import type {
  StoreSectionItem,
  VendorStorefrontProfile,
} from '@/features/erp/storefront-builder/types';

export async function fetchVendorStorefrontProfile(
  slug: string
): Promise<VendorStorefrontProfile | null> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/vendors/{slug}', {
      params: { path: { slug } },
    });
    if (!response.ok || !data) return null;
    return data as unknown as VendorStorefrontProfile;
  } catch {
    return null;
  }
}

export async function fetchVendorSections(
  vendorId: string
): Promise<readonly StoreSectionItem[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/vendors/{vendorId}/sections', {
      params: { path: { vendorId } },
    });
    if (!response.ok || !data) return [];
    const raw = data as unknown;
    return Array.isArray(raw) ? (raw as StoreSectionItem[]) : [];
  } catch {
    return [];
  }
}
