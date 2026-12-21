import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import {
  emptyPaginatedEnvelope,
  unwrapPaginatedEnvelope,
  unwrapPaginatedList,
  type PaginatedResponse,
} from '@/shared/http/paged';
import type { AddressItem } from '@/features/checkout/types';
import type {
  BuyerOrderDetail,
  BuyerOrderListItem,
  BuyerReviewItem,
  MyVendorMembership,
  NotificationItem,
} from '@/features/account/types';

export async function fetchAccountNotifications(): Promise<
  readonly NotificationItem[]
> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/notifications', {
      params: { query: { limit: 100 } },
    });
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<NotificationItem>(data);
  } catch {
    return [];
  }
}

export async function fetchBuyerOrdersPage(params?: {
  readonly page?: number;
  readonly limit?: number;
}): Promise<PaginatedResponse<BuyerOrderListItem>> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 100;
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/orders', {
      params: { query: { page, limit } },
    });
    if (!response.ok || !data) {
      return emptyPaginatedEnvelope<BuyerOrderListItem>(page, limit);
    }
    return unwrapPaginatedEnvelope<BuyerOrderListItem>(data, page, limit);
  } catch {
    return emptyPaginatedEnvelope<BuyerOrderListItem>(page, limit);
  }
}

export async function fetchBuyerOrders(): Promise<readonly BuyerOrderListItem[]> {
  const page = await fetchBuyerOrdersPage({ page: 1, limit: 100 });
  return page.data;
}

export async function fetchBuyerOrderDetail(
  orderId: string
): Promise<BuyerOrderDetail | null> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/orders/{id}', {
      params: { path: { id: orderId } },
    });
    if (!response.ok || !data) return null;
    return data as unknown as BuyerOrderDetail;
  } catch {
    return null;
  }
}

export async function fetchBuyerAddressesPage(params?: {
  readonly page?: number;
  readonly limit?: number;
}): Promise<PaginatedResponse<AddressItem>> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 100;
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/addresses', {
      params: { query: { page, limit } },
    });
    if (!response.ok || !data) {
      return emptyPaginatedEnvelope<AddressItem>(page, limit);
    }
    return unwrapPaginatedEnvelope<AddressItem>(data, page, limit);
  } catch {
    return emptyPaginatedEnvelope<AddressItem>(page, limit);
  }
}

export async function fetchBuyerAddresses(): Promise<readonly AddressItem[]> {
  const page = await fetchBuyerAddressesPage({ page: 1, limit: 100 });
  return page.data;
}

export async function fetchBuyerReviews(): Promise<readonly BuyerReviewItem[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/reviews/me', {
      params: { query: { limit: 100 } },
    });
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<BuyerReviewItem>(data);
  } catch {
    return [];
  }
}

export async function fetchMyVendors(): Promise<readonly MyVendorMembership[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/vendors/me');
    if (!response.ok || !data) return [];
    const raw = data as unknown;
    if (!Array.isArray(raw)) return [];

    return raw
      .map((entry): MyVendorMembership | null => {
        if (!entry || typeof entry !== 'object') return null;
        const record = entry as Record<string, unknown>;
        const nestedVendor =
          record.vendor && typeof record.vendor === 'object'
            ? (record.vendor as Record<string, unknown>)
            : null;
        const source = nestedVendor ?? record;
        const id = typeof source.id === 'string' ? source.id : '';
        const name = typeof source.name === 'string' ? source.name : '';
        const slug = typeof source.slug === 'string' ? source.slug : '';
        const status =
          typeof source.status === 'string' ? source.status : 'pending';
        if (!id || !name) return null;

        const roleObj =
          record.role && typeof record.role === 'object'
            ? (record.role as Record<string, unknown>)
            : null;
        const roleLabel =
          typeof record.role === 'string'
            ? record.role
            : typeof roleObj?.name === 'string'
              ? roleObj.name
              : null;

        return {
          id,
          name,
          slug,
          description:
            typeof source.description === 'string' ? source.description : null,
          status,
          suspensionReason:
            typeof source.suspensionReason === 'string'
              ? source.suspensionReason
              : null,
          role: roleLabel,
          flatShippingFee:
            typeof source.flatShippingFee === 'string' ||
            typeof source.flatShippingFee === 'number'
              ? source.flatShippingFee
              : null,
          createdAt:
            typeof source.createdAt === 'string' ? source.createdAt : undefined,
        };
      })
      .filter((item): item is MyVendorMembership => item !== null);
  } catch {
    return [];
  }
}
