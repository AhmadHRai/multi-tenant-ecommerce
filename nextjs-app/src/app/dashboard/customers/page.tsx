import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import { fetchVendorCustomers } from '@/features/erp/customers/api';
import { CustomersView } from '@/features/erp/customers/customers-view';
import { EmptyState } from '@/shared/ui/empty-state';

interface CustomersPageProps {
  readonly searchParams: Promise<{
    readonly q?: string;
    readonly page?: string;
  }>;
}

export default async function DashboardCustomersPage({
  searchParams,
}: CustomersPageProps) {
  const [params, vendorCtx] = await Promise.all([
    searchParams,
    getErpVendorContext(),
  ]);
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'customers:read')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to view customers."
      />
    );
  }

  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const customers = await fetchVendorCustomers(active.vendor.id, {
    search: params.q,
    page,
    limit: 20,
  });

  return <CustomersView vendorId={active.vendor.id} customers={customers} />;
}
