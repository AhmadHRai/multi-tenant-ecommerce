import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import { fetchVendorStorefrontProfile } from '@/features/erp/storefront-builder/api';
import { SettingsView } from '@/features/erp/settings/settings-view';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardSettingsPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'settings:write')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to edit store settings."
      />
    );
  }

  const profile = await fetchVendorStorefrontProfile(active.vendor.slug);
  if (!profile) {
    return (
      <EmptyState
        title="Settings Unavailable"
        description="Unable to load store profile right now."
      />
    );
  }

  return <SettingsView vendorId={active.vendor.id} profile={profile} />;
}
