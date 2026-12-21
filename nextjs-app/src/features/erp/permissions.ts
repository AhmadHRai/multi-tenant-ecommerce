import type { VendorMembership } from '@/features/erp/types';

export function hasVendorPermission(
  permissions: readonly string[],
  required?: string
): boolean {
  if (!required) return true;
  if (permissions.includes('*')) return true;
  return permissions.includes(required);
}

export interface ErpNavItem {
  readonly title: string;
  readonly href: string;
  readonly icon:
    | 'overview'
    | 'analytics'
    | 'orders'
    | 'inventory'
    | 'movements'
    | 'warehouses'
    | 'suppliers'
    | 'purchase-orders'
    | 'transfers'
    | 'products'
    | 'customers'
    | 'coupons'
    | 'reviews'
    | 'storefront'
    | 'team'
    | 'audit'
    | 'settings';
  readonly permission?: string;
  readonly exact?: boolean;
}

export interface ErpNavGroup {
  readonly label: string;
  readonly items: readonly ErpNavItem[];
}

export const ERP_NAV_GROUPS: readonly ErpNavGroup[] = [
  {
    label: 'Executive',
    items: [
      {
        title: 'Overview',
        href: '/dashboard',
        icon: 'overview',
        permission: 'analytics:read',
        exact: true,
      },
      {
        title: 'Analytics',
        href: '/dashboard/analytics',
        icon: 'analytics',
        permission: 'analytics:read',
      },
    ],
  },
  {
    label: 'Fulfillment',
    items: [
      {
        title: 'Orders & Kanban',
        href: '/dashboard/orders',
        icon: 'orders',
        permission: 'orders:read',
      },
    ],
  },
  {
    label: 'Inventory & Supply Chain',
    items: [
      {
        title: 'Stock Levels',
        href: '/dashboard/inventory',
        icon: 'inventory',
        permission: 'inventory:read',
        exact: true,
      },
      {
        title: 'Movements Ledger',
        href: '/dashboard/inventory/movements',
        icon: 'movements',
        permission: 'inventory:read',
      },
      {
        title: 'Warehouses',
        href: '/dashboard/inventory/warehouses',
        icon: 'warehouses',
        permission: 'inventory:read',
      },
      {
        title: 'Suppliers',
        href: '/dashboard/inventory/suppliers',
        icon: 'suppliers',
        permission: 'inventory:read',
      },
      {
        title: 'Purchase Orders',
        href: '/dashboard/inventory/purchase-orders',
        icon: 'purchase-orders',
        permission: 'inventory:read',
      },
      {
        title: 'Stock Transfers',
        href: '/dashboard/inventory/transfers',
        icon: 'transfers',
        permission: 'inventory:read',
      },
    ],
  },
  {
    label: 'Commerce',
    items: [
      {
        title: 'Products',
        href: '/dashboard/products',
        icon: 'products',
        permission: 'catalog:read',
      },
      {
        title: 'Customers',
        href: '/dashboard/customers',
        icon: 'customers',
        permission: 'customers:read',
      },
      {
        title: 'Coupons',
        href: '/dashboard/coupons',
        icon: 'coupons',
        permission: 'coupons:read',
      },
      {
        title: 'Reviews',
        href: '/dashboard/reviews',
        icon: 'reviews',
        permission: 'reviews:moderate',
      },
      {
        title: 'Storefront',
        href: '/dashboard/storefront',
        icon: 'storefront',
        permission: 'storefront:write',
      },
    ],
  },
  {
    label: 'Organization',
    items: [
      {
        title: 'Team & Roles',
        href: '/dashboard/team',
        icon: 'team',
        permission: 'team:read',
      },
      {
        title: 'Audit Log',
        href: '/dashboard/audit-log',
        icon: 'audit',
        permission: 'audit:read',
      },
      {
        title: 'Settings',
        href: '/dashboard/settings',
        icon: 'settings',
        permission: 'settings:write',
      },
    ],
  },
];

export function filterNavGroupsByPermissions(
  permissions: readonly string[]
): readonly ErpNavGroup[] {
  return ERP_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      hasVendorPermission(permissions, item.permission)
    ),
  })).filter((group) => group.items.length > 0);
}

export function resolveActiveVendorMembership(
  memberships: readonly VendorMembership[],
  cookieVendorId?: string | null
): VendorMembership | null {
  const activeMemberships = memberships.filter(
    (m) => m.status === 'active' && m.vendor.status === 'active'
  );
  if (activeMemberships.length === 0) return null;

  if (cookieVendorId) {
    const matched = activeMemberships.find(
      (m) => m.vendorId === cookieVendorId || m.vendor.id === cookieVendorId
    );
    if (matched) return matched;
  }

  return activeMemberships[0] ?? null;
}
