import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import {
  unwrapPaginatedEnvelope,
  unwrapPaginatedList,
} from '@/shared/http/paged';
import {
  emptyPaginated,
  normalizeReorderQueueItem,
  normalizeSalesSeriesPoint,
  normalizeTopProductItem,
  normalizeVendorOrder,
  unwrapPaginated,
} from '@/features/erp/normalize';
import type {
  AnalyticsOverview,
  InventoryLevelItem,
  PaginatedResponse,
  PurchaseOrderItem,
  ReorderQueueItem,
  SalesSeriesPoint,
  StockMovementItem,
  StockTransferItem,
  SupplierItem,
  TopProductItem,
  VendorOrder,
  VendorVariantOption,
  WarehouseItem,
} from '@/features/erp/types';

// ─────────────────────────────────────────────────────────────────────────────
// ANALYTICS
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchVendorAnalyticsOverview(
  vendorId: string,
  params?: { readonly from?: string; readonly to?: string }
): Promise<AnalyticsOverview | null> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/analytics/overview',
      {
        params: {
          path: { vendorId },
          query: { from: params?.from, to: params?.to },
        },
      }
    );
    if (!response.ok || !data) return null;
    return data as unknown as AnalyticsOverview;
  } catch {
    return null;
  }
}

export async function fetchVendorSalesSeries(
  vendorId: string,
  params?: {
    readonly from?: string;
    readonly to?: string;
    readonly granularity?: 'day' | 'week' | 'month';
  }
): Promise<readonly SalesSeriesPoint[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/analytics/sales-series',
      {
        params: {
          path: { vendorId },
          query: {
            from: params?.from,
            to: params?.to,
            granularity: params?.granularity,
          },
        },
      }
    );
    if (!response.ok || !data) return [];
    const raw = data as unknown;
    return Array.isArray(raw) ? raw.map(normalizeSalesSeriesPoint) : [];
  } catch {
    return [];
  }
}

export async function fetchVendorTopProducts(
  vendorId: string,
  params?: {
    readonly from?: string;
    readonly to?: string;
    readonly limit?: number;
  }
): Promise<readonly TopProductItem[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/analytics/top-products',
      {
        params: {
          path: { vendorId },
          query: {
            from: params?.from,
            to: params?.to,
            limit: params?.limit ?? 10,
          },
        },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedEnvelope(data).data.map(normalizeTopProductItem);
  } catch {
    return [];
  }
}

export async function fetchVendorReorderQueue(
  vendorId: string,
  params?: { readonly page?: number; readonly limit?: number }
): Promise<PaginatedResponse<ReorderQueueItem>> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/analytics/reorder-queue',
      {
        params: {
          path: { vendorId },
          query: { page: params?.page ?? 1, limit: params?.limit ?? 10 },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<ReorderQueueItem>(params?.page, params?.limit);
    }
    const paged = unwrapPaginated<unknown>(data, params?.page, params?.limit);
    return {
      ...paged,
      items: paged.items.map(normalizeReorderQueueItem),
    };
  } catch {
    return emptyPaginated<ReorderQueueItem>(params?.page, params?.limit);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ORDERS
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchVendorOrders(
  vendorId: string
): Promise<readonly VendorOrder[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/vendors/{vendorId}/orders', {
      params: { path: { vendorId }, query: { limit: 100 } },
    });
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<unknown>(data).map(normalizeVendorOrder);
  } catch {
    return [];
  }
}

export async function fetchVendorOrderDetail(
  vendorId: string,
  orderId: string
): Promise<VendorOrder | null> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/orders/{id}',
      {
        params: { path: { vendorId, id: orderId } },
      }
    );
    if (!response.ok || !data) return null;
    return normalizeVendorOrder(data);
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// INVENTORY & WAREHOUSES
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchVendorWarehouses(
  vendorId: string
): Promise<readonly WarehouseItem[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/warehouses',
      {
        params: { path: { vendorId }, query: { limit: 100 } },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<WarehouseItem>(data);
  } catch {
    return [];
  }
}

export async function fetchInventoryLevels(
  vendorId: string,
  params?: {
    readonly warehouseId?: string;
    readonly lowStockOnly?: boolean;
    readonly search?: string;
    readonly page?: number;
    readonly limit?: number;
  }
): Promise<PaginatedResponse<InventoryLevelItem>> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/inventory/levels',
      {
        params: {
          path: { vendorId },
          query: {
            warehouseId: params?.warehouseId || undefined,
            lowStockOnly: params?.lowStockOnly ? true : undefined,
            search: params?.search || undefined,
            page: params?.page ?? 1,
            limit: params?.limit ?? 20,
          },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<InventoryLevelItem>(params?.page, params?.limit);
    }
    return unwrapPaginated<InventoryLevelItem>(data, params?.page, params?.limit);
  } catch {
    return emptyPaginated<InventoryLevelItem>(params?.page, params?.limit);
  }
}

export async function fetchStockMovements(
  vendorId: string,
  params?: {
    readonly warehouseId?: string;
    readonly variantId?: string;
    readonly reason?: string;
    readonly page?: number;
    readonly limit?: number;
  }
): Promise<PaginatedResponse<StockMovementItem>> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/inventory/movements',
      {
        params: {
          path: { vendorId },
          query: {
            warehouseId: params?.warehouseId || undefined,
            variantId: params?.variantId || undefined,
            reason: (params?.reason || undefined) as
              | 'purchase_reserve'
              | 'order_ship'
              | 'order_cancel_release'
              | 'return_restock'
              | 'po_receive'
              | 'transfer_out'
              | 'transfer_in'
              | 'cycle_count'
              | 'damaged'
              | 'lost'
              | 'found'
              | 'correction'
              | undefined,
            page: params?.page ?? 1,
            limit: params?.limit ?? 25,
          },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<StockMovementItem>(params?.page, params?.limit);
    }
    return unwrapPaginated<StockMovementItem>(data, params?.page, params?.limit);
  } catch {
    return emptyPaginated<StockMovementItem>(params?.page, params?.limit);
  }
}

export async function fetchVendorVariantOptions(
  vendorId: string
): Promise<readonly VendorVariantOption[]> {
  const levels = await fetchInventoryLevels(vendorId, { page: 1, limit: 100 });
  const seen = new Map<string, VendorVariantOption>();
  for (const level of levels.items) {
    if (!seen.has(level.variantId)) {
      seen.set(level.variantId, {
        variantId: level.variantId,
        sku: level.variant.sku,
        productTitle: level.variant.product.title,
        costPrice: Number(level.variant.costPrice ?? 0),
      });
    }
  }
  return Array.from(seen.values());
}

// ─────────────────────────────────────────────────────────────────────────────
// SUPPLIERS, PURCHASE ORDERS & TRANSFERS
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchVendorSuppliers(
  vendorId: string,
  params?: { readonly search?: string; readonly page?: number; readonly limit?: number }
): Promise<PaginatedResponse<SupplierItem>> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/suppliers',
      {
        params: {
          path: { vendorId },
          query: {
            search: params?.search || undefined,
            page: params?.page ?? 1,
            limit: params?.limit ?? 50,
          },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<SupplierItem>(params?.page, params?.limit);
    }
    return unwrapPaginated<SupplierItem>(data, params?.page, params?.limit);
  } catch {
    return emptyPaginated<SupplierItem>(params?.page, params?.limit);
  }
}

export async function fetchPurchaseOrders(
  vendorId: string,
  params?: {
    readonly status?: string;
    readonly search?: string;
    readonly page?: number;
    readonly limit?: number;
  }
): Promise<PaginatedResponse<PurchaseOrderItem>> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/purchase-orders',
      {
        params: {
          path: { vendorId },
          query: {
            status: (params?.status || undefined) as
              | 'draft'
              | 'ordered'
              | 'partially_received'
              | 'received'
              | 'cancelled'
              | undefined,
            search: params?.search || undefined,
            page: params?.page ?? 1,
            limit: params?.limit ?? 20,
          },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<PurchaseOrderItem>(params?.page, params?.limit);
    }
    return unwrapPaginated<PurchaseOrderItem>(data, params?.page, params?.limit);
  } catch {
    return emptyPaginated<PurchaseOrderItem>(params?.page, params?.limit);
  }
}

export async function fetchStockTransfers(
  vendorId: string,
  params?: {
    readonly status?: string;
    readonly page?: number;
    readonly limit?: number;
  }
): Promise<PaginatedResponse<StockTransferItem>> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/transfers',
      {
        params: {
          path: { vendorId },
          query: {
            status: (params?.status || undefined) as
              | 'draft'
              | 'in_transit'
              | 'completed'
              | 'cancelled'
              | undefined,
            page: params?.page ?? 1,
            limit: params?.limit ?? 20,
          },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<StockTransferItem>(params?.page, params?.limit);
    }
    return unwrapPaginated<StockTransferItem>(data, params?.page, params?.limit);
  } catch {
    return emptyPaginated<StockTransferItem>(params?.page, params?.limit);
  }
}
