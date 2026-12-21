import {
  emptyPaginatedEnvelope,
  unwrapPaginatedEnvelope,
} from '@/shared/http/paged';
import type {
  OrderItemDetail,
  OrderShippingAddress,
  OrderStatusHistoryEntry,
  PaginatedResponse,
  ReorderQueueItem,
  SalesSeriesPoint,
  TopProductItem,
  VendorOrder,
} from '@/features/erp/types';
import type { CustomerOrderSummary } from '@/features/erp/customers/types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function emptyPaginated<T>(
  page = 1,
  limit = 20
): PaginatedResponse<T> {
  const envelope = emptyPaginatedEnvelope<T>(page, limit);
  return {
    items: [...envelope.data],
    total: envelope.meta.total,
    page: envelope.meta.page,
    limit: envelope.meta.limit,
    totalPages: envelope.meta.totalPages,
  };
}

/**
 * Normalizes canonical NestJS `{ data, meta }` paginated responses into the
 * ERP page contract, falling back to an empty page on malformed payloads.
 */
export function unwrapPaginated<T>(
  raw: unknown,
  fallbackPage = 1,
  fallbackLimit = 20
): PaginatedResponse<T> {
  const envelope = unwrapPaginatedEnvelope<T>(raw, fallbackPage, fallbackLimit);
  return {
    items: [...envelope.data],
    total: envelope.meta.total,
    page: envelope.meta.page,
    limit: envelope.meta.limit,
    totalPages: envelope.meta.totalPages,
  };
}

function formatSeriesPeriod(rawPeriod: string): string {
  if (!rawPeriod) return '';
  if (rawPeriod.includes('T')) {
    const date = new Date(rawPeriod);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    }
  }
  return rawPeriod;
}

export function normalizeSalesSeriesPoint(raw: unknown): SalesSeriesPoint {
  const obj = isRecord(raw) ? raw : {};
  const periodRaw = asString(obj.period) || asString(obj.bucket);
  return {
    period: formatSeriesPeriod(periodRaw),
    gmv: asNumber(obj.gmv),
    netRevenue: asNumber(obj.netRevenue),
    cogs: asNumber(obj.cogs),
    grossProfit: asNumber(obj.grossProfit),
    orderCount: asNumber(obj.orderCount),
  };
}

export function normalizeTopProductItem(raw: unknown): TopProductItem {
  const obj = isRecord(raw) ? raw : {};
  const productId = asString(obj.productId);
  return {
    productId,
    productTitle: asString(obj.productTitle) || asString(obj.title, 'Product'),
    variantId: asString(obj.variantId) || productId,
    sku: asString(obj.sku),
    unitsSold: asNumber(obj.unitsSold),
    revenue: asNumber(obj.revenue),
    cogs: asNumber(obj.cogs),
    grossProfit: asNumber(obj.grossProfit),
  };
}

export function normalizeReorderQueueItem(raw: unknown): ReorderQueueItem {
  const obj = isRecord(raw) ? raw : {};
  const variant = isRecord(obj.variant) ? obj.variant : null;
  const product = variant && isRecord(variant.product) ? variant.product : null;
  const warehouse = isRecord(obj.warehouse) ? obj.warehouse : null;

  const onHand = asNumber(obj.onHand);
  const reserved = asNumber(obj.reserved);

  return {
    id: asString(obj.id),
    variantId: asString(obj.variantId) || asString(variant?.id),
    warehouseId: asString(obj.warehouseId) || asString(warehouse?.id),
    productId: asOptionalString(obj.productId) ?? asOptionalString(product?.id),
    sku: asString(obj.sku) || asString(variant?.sku, '—'),
    productTitle:
      asString(obj.productTitle) || asString(product?.title, 'Product'),
    warehouseName:
      asString(obj.warehouseName) || asString(warehouse?.name, 'Warehouse'),
    warehouseCode:
      asString(obj.warehouseCode) || asString(warehouse?.code, '—'),
    onHand,
    reserved,
    available:
      typeof obj.available === 'number' ? obj.available : onHand - reserved,
    incoming: asNumber(obj.incoming),
    reorderPoint: asNumber(obj.reorderPoint),
    reorderQty: asNumber(obj.reorderQty, 10),
    costPrice: asNumber(obj.costPrice, asNumber(variant?.costPrice)),
  };
}

function normalizeShippingAddress(raw: unknown): OrderShippingAddress | null {
  if (!isRecord(raw)) return null;
  return {
    fullName: asOptionalString(raw.fullName) ?? undefined,
    phone: asOptionalString(raw.phone) ?? undefined,
    line1: asOptionalString(raw.line1) ?? undefined,
    line2: asOptionalString(raw.line2) ?? undefined,
    city: asOptionalString(raw.city) ?? undefined,
    state: asOptionalString(raw.state) ?? undefined,
    postalCode: asOptionalString(raw.postalCode) ?? undefined,
    country: asOptionalString(raw.country) ?? undefined,
  };
}

function normalizeOrderItem(raw: unknown): OrderItemDetail {
  const obj = isRecord(raw) ? raw : {};
  const variant = isRecord(obj.variant) ? obj.variant : null;
  const nestedProduct =
    variant && isRecord(variant.product) ? variant.product : null;
  const directProduct = isRecord(obj.product) ? obj.product : null;
  const product = directProduct ?? nestedProduct;

  return {
    id: asString(obj.id),
    quantity: asNumber(obj.quantity, 1),
    unitPriceAtPurchase:
      typeof obj.unitPriceAtPurchase === 'string' ||
      typeof obj.unitPriceAtPurchase === 'number'
        ? obj.unitPriceAtPurchase
        : 0,
    unitCostAtPurchase:
      typeof obj.unitCostAtPurchase === 'string' ||
      typeof obj.unitCostAtPurchase === 'number'
        ? obj.unitCostAtPurchase
        : 0,
    product: product
      ? {
          id: asString(product.id),
          title: asString(product.title, 'Product'),
        }
      : null,
    variant: variant
      ? {
          id: asString(variant.id),
          sku: asString(variant.sku, '—'),
          attributes: isRecord(variant.attributes)
            ? (variant.attributes as Record<string, string>)
            : null,
        }
      : null,
  };
}

function normalizeStatusHistory(raw: unknown): OrderStatusHistoryEntry {
  const obj = isRecord(raw) ? raw : {};
  return {
    id: asString(obj.id),
    fromStatus: asOptionalString(obj.fromStatus),
    toStatus: asString(obj.toStatus) || asString(obj.status, 'pending'),
    note: asOptionalString(obj.note),
    createdAt: asString(obj.createdAt) || asString(obj.changedAt),
  };
}

export function normalizeVendorOrder(raw: unknown): VendorOrder {
  const obj = isRecord(raw) ? raw : {};
  const rawBuyer = isRecord(obj.buyer)
    ? obj.buyer
    : isRecord(obj.user)
      ? obj.user
      : null;

  const rawAddress = obj.shippingAddress ?? obj.shippingAddressSnapshot;

  return {
    id: asString(obj.id),
    status: asString(obj.status, 'pending'),
    paymentStatus: asOptionalString(obj.paymentStatus),
    subtotal:
      typeof obj.subtotal === 'string' || typeof obj.subtotal === 'number'
        ? obj.subtotal
        : 0,
    discountAmount:
      typeof obj.discountAmount === 'string' ||
      typeof obj.discountAmount === 'number'
        ? obj.discountAmount
        : 0,
    shippingFee:
      typeof obj.shippingFee === 'string' || typeof obj.shippingFee === 'number'
        ? obj.shippingFee
        : 0,
    total:
      typeof obj.total === 'string' || typeof obj.total === 'number'
        ? obj.total
        : 0,
    createdAt: asString(obj.createdAt),
    updatedAt: asOptionalString(obj.updatedAt) ?? undefined,
    shippingAddress: normalizeShippingAddress(rawAddress),
    buyer: rawBuyer
      ? {
          id: asString(rawBuyer.id),
          name: asOptionalString(rawBuyer.name),
          email: asString(rawBuyer.email),
        }
      : null,
    items: Array.isArray(obj.items)
      ? obj.items.map(normalizeOrderItem)
      : undefined,
    shipments: Array.isArray(obj.shipments)
      ? (obj.shipments as VendorOrder['shipments'])
      : undefined,
    statusHistory: Array.isArray(obj.statusHistory)
      ? obj.statusHistory.map(normalizeStatusHistory)
      : undefined,
  };
}

export function normalizeCustomerOrder(raw: unknown): CustomerOrderSummary {
  const obj = isRecord(raw) ? raw : {};
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  return {
    id: asString(obj.id),
    status: asString(obj.status, 'pending'),
    total:
      typeof obj.total === 'string' || typeof obj.total === 'number'
        ? obj.total
        : 0,
    createdAt: asString(obj.createdAt),
    items: rawItems.map((itemRaw) => {
      const item = isRecord(itemRaw) ? itemRaw : {};
      const variant = isRecord(item.variant) ? item.variant : null;
      const product = isRecord(item.product)
        ? item.product
        : variant && isRecord(variant.product)
          ? variant.product
          : null;
      return {
        id: asString(item.id),
        quantity: asNumber(item.quantity, 1),
        unitPriceAtPurchase:
          typeof item.unitPriceAtPurchase === 'string' ||
          typeof item.unitPriceAtPurchase === 'number'
            ? item.unitPriceAtPurchase
            : 0,
        product: product
          ? {
              id: asOptionalString(product.id) ?? undefined,
              title: asString(product.title, 'Item'),
            }
          : null,
        sku: asOptionalString(variant?.sku) ?? undefined,
      };
    }),
  };
}
