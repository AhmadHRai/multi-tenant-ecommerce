import type { PlatformRole } from '@/shared/auth/session';

export type AdminNavIcon =
  | 'overview'
  | 'vendors'
  | 'products'
  | 'users'
  | 'categories'
  | 'reviews'
  | 'audit';

export interface AdminNavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: AdminNavIcon;
  readonly exact?: boolean;
  readonly allowedRoles: readonly PlatformRole[];
}

export const ADMIN_STAFF_ROLES: readonly PlatformRole[] = [
  'platform_admin',
  'platform_ops',
  'platform_support',
];

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    href: '/admin',
    label: 'Overview',
    icon: 'overview',
    exact: true,
    allowedRoles: ['platform_admin', 'platform_ops', 'platform_support'],
  },
  {
    href: '/admin/vendors',
    label: 'Vendors',
    icon: 'vendors',
    allowedRoles: ['platform_admin', 'platform_ops', 'platform_support'],
  },
  {
    href: '/admin/products',
    label: 'Products',
    icon: 'products',
    allowedRoles: ['platform_admin', 'platform_ops', 'platform_support'],
  },
  {
    href: '/admin/users',
    label: 'Users',
    icon: 'users',
    allowedRoles: ['platform_admin', 'platform_support'],
  },
  {
    href: '/admin/categories',
    label: 'Categories & Attributes',
    icon: 'categories',
    allowedRoles: ['platform_admin', 'platform_ops'],
  },
  {
    href: '/admin/reviews',
    label: 'Reviews Moderation',
    icon: 'reviews',
    allowedRoles: ['platform_admin', 'platform_support'],
  },
  {
    href: '/admin/audit-log',
    label: 'Platform Audit Log',
    icon: 'audit',
    allowedRoles: ['platform_admin'],
  },
];

export function filterAdminNavByRole(
  role: PlatformRole
): readonly AdminNavItem[] {
  return ADMIN_NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

export function canManageVendors(role: PlatformRole): boolean {
  return role === 'platform_admin' || role === 'platform_ops';
}

export function canDeleteVendors(role: PlatformRole): boolean {
  return role === 'platform_admin';
}

export function canManageUsers(role: PlatformRole): boolean {
  return role === 'platform_admin';
}

export function canViewUsers(role: PlatformRole): boolean {
  return role === 'platform_admin' || role === 'platform_support';
}

export function canDeleteUsers(role: PlatformRole): boolean {
  return role === 'platform_admin';
}

export function canModerateProducts(role: PlatformRole): boolean {
  return role === 'platform_admin' || role === 'platform_ops';
}

export function canDeleteProducts(role: PlatformRole): boolean {
  return role === 'platform_admin';
}

export function canViewReviews(role: PlatformRole): boolean {
  return role === 'platform_admin' || role === 'platform_support';
}

export function canModerateReviews(role: PlatformRole): boolean {
  return role === 'platform_admin' || role === 'platform_support';
}

export function canViewAuditLog(role: PlatformRole): boolean {
  return role === 'platform_admin';
}

export function formatPlatformRoleLabel(role: PlatformRole): string {
  switch (role) {
    case 'platform_admin':
      return 'Platform Admin';
    case 'platform_ops':
      return 'Platform Ops';
    case 'platform_support':
      return 'Platform Support';
    default:
      return 'Buyer';
  }
}
