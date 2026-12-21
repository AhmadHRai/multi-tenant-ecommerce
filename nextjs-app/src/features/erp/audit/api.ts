import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import { emptyPaginated, unwrapPaginated } from '@/features/erp/normalize';
import type { PaginatedResponse } from '@/features/erp/types';
import type { AuditLogEntry } from '@/features/erp/audit/types';

export async function fetchVendorAuditLogs(
  vendorId: string,
  params?: {
    readonly action?: string;
    readonly entityType?: string;
    readonly page?: number;
    readonly limit?: number;
  }
): Promise<PaginatedResponse<AuditLogEntry>> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 25;
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/audit-logs',
      {
        params: {
          path: { vendorId },
          query: {
            action: params?.action || undefined,
            entityType: params?.entityType || undefined,
            page,
            limit,
          },
        },
      }
    );
    if (!response.ok || !data) {
      return emptyPaginated<AuditLogEntry>(page, limit);
    }
    return unwrapPaginated<AuditLogEntry>(data, page, limit);
  } catch {
    return emptyPaginated<AuditLogEntry>(page, limit);
  }
}
