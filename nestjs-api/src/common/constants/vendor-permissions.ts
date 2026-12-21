export const VENDOR_PERMISSIONS = [
  'catalog:read',
  'catalog:write',
  'inventory:read',
  'inventory:write',
  'warehouses:write',
  'suppliers:write',
  'purchase_orders:write',
  'transfers:write',
  'orders:read',
  'orders:fulfill',
  'orders:refund',
  'shipments:write',
  'returns:manage',
  'coupons:read',
  'coupons:write',
  'storefront:write',
  'analytics:read',
  'customers:read',
  'reviews:moderate',
  'team:read',
  'team:manage',
  'audit:read',
  'settings:write',
] as const;

export type VendorPermission = (typeof VENDOR_PERMISSIONS)[number];

export interface SystemVendorRolePreset {
  slug: string;
  name: string;
  description: string;
  permissions: string[];
}

export const SYSTEM_VENDOR_ROLE_PRESETS: readonly SystemVendorRolePreset[] = [
  {
    slug: 'owner',
    name: 'Owner',
    description:
      'Full access to all store settings, roles, inventory, fulfillment, and financials.',
    permissions: ['*'],
  },
  {
    slug: 'manager',
    name: 'Store Manager',
    description:
      'Manages catalog, inventory, orders, fulfillment, coupons, storefront, analytics, customers, and team.',
    permissions: [
      'catalog:read',
      'catalog:write',
      'inventory:read',
      'inventory:write',
      'warehouses:write',
      'suppliers:write',
      'purchase_orders:write',
      'transfers:write',
      'orders:read',
      'orders:fulfill',
      'orders:refund',
      'shipments:write',
      'returns:manage',
      'coupons:read',
      'coupons:write',
      'storefront:write',
      'analytics:read',
      'customers:read',
      'reviews:moderate',
      'team:read',
      'team:manage',
      'audit:read',
      'settings:write',
    ],
  },
  {
    slug: 'inventory_clerk',
    name: 'Inventory Clerk',
    description:
      'Manages stock levels, warehouses, suppliers, purchase orders, and stock transfers.',
    permissions: [
      'inventory:read',
      'inventory:write',
      'warehouses:write',
      'suppliers:write',
      'purchase_orders:write',
      'transfers:write',
    ],
  },
  {
    slug: 'fulfillment_agent',
    name: 'Fulfillment Agent',
    description:
      'Processes orders, creates shipments, manages returns, and views inventory.',
    permissions: [
      'orders:read',
      'orders:fulfill',
      'shipments:write',
      'returns:manage',
      'inventory:read',
    ],
  },
  {
    slug: 'catalog_editor',
    name: 'Catalog Editor',
    description:
      'Creates and updates products, variants, and storefront sections.',
    permissions: ['catalog:read', 'catalog:write', 'storefront:write'],
  },
  {
    slug: 'accountant',
    name: 'Accountant',
    description:
      'Views analytics, orders, coupons, inventory valuation, and processes refunds.',
    permissions: [
      'analytics:read',
      'orders:read',
      'orders:refund',
      'coupons:read',
      'inventory:read',
    ],
  },
  {
    slug: 'support_agent',
    name: 'Support Agent',
    description:
      'Handles customer inquiries, order lookups, returns, and review moderation.',
    permissions: [
      'orders:read',
      'returns:manage',
      'customers:read',
      'reviews:moderate',
    ],
  },
] as const;
