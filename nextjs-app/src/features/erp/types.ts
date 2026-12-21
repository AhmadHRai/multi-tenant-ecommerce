export interface VendorRoleSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly permissions: readonly string[];
}

export interface VendorSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: 'pending' | 'active' | 'suspended' | 'deleted' | string;
  readonly suspensionReason?: string | null;
  readonly logoUrl?: string | null;
  readonly description?: string | null;
}

export interface VendorMembership {
  readonly id: string;
  readonly vendorId: string;
  readonly status: 'active' | 'invited' | 'suspended' | string;
  readonly role?: VendorRoleSummary | null;
  readonly vendor: VendorSummary;
}

export interface AnalyticsOverview {
  readonly gmv: number;
  readonly netRevenue: number;
  readonly cogs: number;
  readonly grossProfit: number;
  readonly grossMarginPct: number;
  readonly orderCount: number;
  readonly aov: number;
  readonly lowStockCount: number;
  readonly inventoryValuation: number;
  readonly ordersByStatus: Readonly<Record<string, number>>;
}

export interface SalesSeriesPoint {
  readonly period: string;
  readonly gmv: number;
  readonly netRevenue: number;
  readonly cogs: number;
  readonly grossProfit: number;
  readonly orderCount: number;
}

export interface TopProductItem {
  readonly productId: string;
  readonly productTitle: string;
  readonly variantId: string;
  readonly sku: string;
  readonly unitsSold: number;
  readonly revenue: number;
  readonly cogs: number;
  readonly grossProfit: number;
}

export interface ReorderQueueItem {
  readonly id: string;
  readonly variantId: string;
  readonly warehouseId: string;
  readonly productId?: string | null;
  readonly sku: string;
  readonly productTitle: string;
  readonly warehouseName: string;
  readonly warehouseCode: string;
  readonly onHand: number;
  readonly reserved: number;
  readonly available: number;
  readonly incoming: number;
  readonly reorderPoint: number;
  readonly reorderQty: number;
  readonly costPrice: number;
}

export interface PaginatedResponse<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

export interface OrderShippingAddress {
  readonly fullName?: string;
  readonly phone?: string;
  readonly line1?: string;
  readonly line2?: string;
  readonly city?: string;
  readonly state?: string;
  readonly postalCode?: string;
  readonly country?: string;
}

export interface OrderItemDetail {
  readonly id: string;
  readonly quantity: number;
  readonly unitPriceAtPurchase: number | string;
  readonly unitCostAtPurchase?: number | string;
  readonly product?: {
    readonly id: string;
    readonly title: string;
  } | null;
  readonly variant?: {
    readonly id: string;
    readonly sku: string;
    readonly attributes?: Record<string, string> | null;
  } | null;
}

export interface OrderShipment {
  readonly id: string;
  readonly orderId: string;
  readonly warehouseId?: string | null;
  readonly carrier: string;
  readonly trackingNumber: string;
  readonly trackingUrl?: string | null;
  readonly notes?: string | null;
  readonly shippedAt?: string | null;
  readonly deliveredAt?: string | null;
  readonly warehouse?: {
    readonly id: string;
    readonly name: string;
    readonly code: string;
  } | null;
}

export interface OrderStatusHistoryEntry {
  readonly id: string;
  readonly fromStatus?: string | null;
  readonly toStatus: string;
  readonly note?: string | null;
  readonly createdAt: string;
}

export interface VendorOrder {
  readonly id: string;
  readonly status: string;
  readonly paymentStatus?: string | null;
  readonly subtotal: number | string;
  readonly discountAmount?: number | string;
  readonly shippingFee?: number | string;
  readonly total: number | string;
  readonly createdAt: string;
  readonly updatedAt?: string;
  readonly shippingAddress?: OrderShippingAddress | null;
  readonly buyer?: {
    readonly id: string;
    readonly name?: string | null;
    readonly email: string;
  } | null;
  readonly items?: readonly OrderItemDetail[];
  readonly shipments?: readonly OrderShipment[];
  readonly statusHistory?: readonly OrderStatusHistoryEntry[];
}

export interface WarehouseItem {
  readonly id: string;
  readonly vendorId: string;
  readonly name: string;
  readonly code: string;
  readonly address?: Record<string, string> | null;
  readonly isDefault: boolean;
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface InventoryLevelItem {
  readonly id: string;
  readonly vendorId: string;
  readonly variantId: string;
  readonly warehouseId: string;
  readonly onHand: number;
  readonly reserved: number;
  readonly incoming: number;
  readonly reorderPoint: number;
  readonly reorderQty: number;
  readonly available?: number;
  readonly valuation?: number;
  readonly variant: {
    readonly id: string;
    readonly sku: string;
    readonly price: number | string;
    readonly costPrice?: number | string;
    readonly product: {
      readonly id: string;
      readonly title: string;
    };
  };
  readonly warehouse: {
    readonly id: string;
    readonly name: string;
    readonly code: string;
  };
}

export interface StockMovementItem {
  readonly id: string;
  readonly variantId: string;
  readonly warehouseId: string;
  readonly changeOnHand: number;
  readonly changeReserved: number;
  readonly balanceAfter: number;
  readonly unitCost?: number | string | null;
  readonly reason: string;
  readonly referenceType?: string | null;
  readonly referenceId?: string | null;
  readonly note?: string | null;
  readonly createdAt: string;
  readonly variant?: {
    readonly id: string;
    readonly sku: string;
    readonly product?: {
      readonly id: string;
      readonly title: string;
    };
  };
  readonly warehouse?: {
    readonly id: string;
    readonly name: string;
    readonly code: string;
  };
  readonly actor?: {
    readonly id: string;
    readonly name?: string | null;
    readonly email?: string;
  } | null;
}

export interface SupplierItem {
  readonly id: string;
  readonly vendorId: string;
  readonly name: string;
  readonly contactName?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly address?: string | null;
  readonly leadTimeDays?: number | null;
  readonly paymentTerms?: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface PurchaseOrderLineItem {
  readonly id: string;
  readonly variantId: string;
  readonly quantityOrdered: number;
  readonly quantityReceived: number;
  readonly unitCost: number | string;
  readonly variant?: {
    readonly id: string;
    readonly sku: string;
    readonly product?: {
      readonly id: string;
      readonly title: string;
    };
  };
}

export interface PurchaseOrderItem {
  readonly id: string;
  readonly vendorId: string;
  readonly supplierId: string;
  readonly warehouseId: string;
  readonly poNumber: string;
  readonly status: string;
  readonly expectedAt?: string | null;
  readonly receivedAt?: string | null;
  readonly notes?: string | null;
  readonly totalCost: number | string;
  readonly createdAt: string;
  readonly supplier?: {
    readonly id: string;
    readonly name: string;
  };
  readonly warehouse?: {
    readonly id: string;
    readonly name: string;
    readonly code: string;
  };
  readonly items: readonly PurchaseOrderLineItem[];
}

export interface StockTransferLineItem {
  readonly id: string;
  readonly variantId: string;
  readonly quantity: number;
  readonly variant?: {
    readonly id: string;
    readonly sku: string;
    readonly product?: {
      readonly id: string;
      readonly title: string;
    };
  };
}

export interface StockTransferItem {
  readonly id: string;
  readonly vendorId: string;
  readonly fromWarehouseId: string;
  readonly toWarehouseId: string;
  readonly status: string;
  readonly notes?: string | null;
  readonly createdAt: string;
  readonly fromWarehouse?: {
    readonly id: string;
    readonly name: string;
    readonly code: string;
  };
  readonly toWarehouse?: {
    readonly id: string;
    readonly name: string;
    readonly code: string;
  };
  readonly items: readonly StockTransferLineItem[];
}

export interface VendorVariantOption {
  readonly variantId: string;
  readonly sku: string;
  readonly productTitle: string;
  readonly costPrice: number;
}
