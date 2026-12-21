import 'server-only';

import { z } from 'zod';

import { createServerApiClient } from '@/shared/api/client';
import { unwrapPaginatedEnvelope } from '@/shared/http/paged';
import {
  adminAttributeSchema,
  adminAuditLogSchema,
  adminCategoryNodeSchema,
  adminOverviewSchema,
  adminProductSchema,
  adminReviewSchema,
  adminUserSchema,
  adminVendorSchema,
  paginationMetaSchema,
  type AdminAttribute,
  type AdminAuditLog,
  type AdminCategoryNode,
  type AdminOverview,
  type AdminPlatformRole,
  type AdminProduct,
  type AdminProductStatus,
  type AdminReview,
  type AdminReviewStatus,
  type AdminUser,
  type AdminUserStatus,
  type AdminVendor,
  type AdminVendorStatus,
  type PaginationMeta,
} from '@/features/admin/types';

function buildFallbackMeta(page = 1, limit = 20): PaginationMeta {
  return { total: 0, page, limit, totalPages: 1 };
}

function parsePaginatedResult<T>(
  data: unknown,
  itemSchema: z.ZodType<T, z.ZodTypeDef, unknown>,
  fallbackMeta: PaginationMeta
): { data: readonly T[]; meta: PaginationMeta } {
  const envelopeSchema = z.object({
    data: z.array(itemSchema),
    meta: paginationMetaSchema,
  });
  const parsed = envelopeSchema.safeParse(data);
  if (!parsed.success) {
    console.error('[admin/api] Invalid paginated payload:', parsed.error.flatten());
    return { data: [], meta: fallbackMeta };
  }
  return parsed.data;
}

export async function getAdminOverview(): Promise<AdminOverview | null> {
  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/admin/analytics/overview');
  if (!response.ok || !data) {
    console.error('[admin/api] Failed to fetch admin overview:', response.status);
    return null;
  }
  const parsed = adminOverviewSchema.safeParse(data);
  if (!parsed.success) {
    console.error('[admin/api] Invalid admin overview payload:', parsed.error.flatten());
    return null;
  }
  return parsed.data;
}

export async function getAdminVendors(
  params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: AdminVendorStatus;
  } = {}
): Promise<{ data: readonly AdminVendor[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const fallbackMeta = buildFallbackMeta(page, limit);

  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/vendors/admin', {
    params: {
      query: {
        page,
        limit,
        search: params.search?.trim() || undefined,
        status: params.status || undefined,
      },
    },
  });
  if (!response.ok || !data) {
    console.error('[admin/api] Failed to fetch admin vendors:', response.status);
    return { data: [], meta: fallbackMeta };
  }
  return parsePaginatedResult(data, adminVendorSchema, fallbackMeta);
}

export async function getAdminUsers(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: AdminUserStatus;
  platformRole?: AdminPlatformRole;
}): Promise<{ data: readonly AdminUser[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const fallbackMeta = buildFallbackMeta(page, limit);

  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/admin/users', {
    params: {
      query: {
        page,
        limit,
        search: params.search?.trim() || undefined,
        status: params.status || undefined,
        platformRole: params.platformRole || undefined,
      },
    },
  });

  if (!response.ok || !data) return { data: [], meta: fallbackMeta };
  return parsePaginatedResult(data, adminUserSchema, fallbackMeta);
}

export async function getAdminProducts(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: AdminProductStatus;
  vendorId?: string;
  categoryId?: string;
}): Promise<{ data: readonly AdminProduct[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const fallbackMeta = buildFallbackMeta(page, limit);

  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/admin/products', {
    params: {
      query: {
        page,
        limit,
        search: params.search?.trim() || undefined,
        status: params.status || undefined,
        vendorId: params.vendorId || undefined,
        categoryId: params.categoryId || undefined,
      },
    },
  });

  if (!response.ok || !data) return { data: [], meta: fallbackMeta };
  return parsePaginatedResult(data, adminProductSchema, fallbackMeta);
}

export async function getAdminProductDetail(
  id: string
): Promise<AdminProduct | null> {
  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/admin/products/{id}', {
    params: { path: { id } },
  });
  if (!response.ok || !data) return null;
  const parsed = adminProductSchema.safeParse(data);
  if (!parsed.success) {
    console.error('[admin/api] Invalid admin product detail:', parsed.error.flatten());
    return null;
  }
  return parsed.data;
}

export async function getAdminCategoriesTree(): Promise<
  readonly AdminCategoryNode[]
> {
  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/categories');
  if (!response.ok || !data) return [];
  const parsed = z.array(adminCategoryNodeSchema).safeParse(data);
  return parsed.success ? parsed.data : [];
}

export async function getAdminAttributes(): Promise<readonly AdminAttribute[]> {
  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/attributes', {
    params: { query: { limit: 100 } },
  });
  if (!response.ok || !data) return [];
  const parsed = z
    .array(adminAttributeSchema)
    .safeParse(unwrapPaginatedEnvelope(data).data);
  return parsed.success ? parsed.data : [];
}

export async function getAdminReviews(
  params: {
    page?: number;
    limit?: number;
    status?: AdminReviewStatus;
    vendorId?: string;
    search?: string;
  } = {}
): Promise<{ data: readonly AdminReview[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const fallbackMeta = buildFallbackMeta(page, limit);

  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/admin/reviews', {
    params: {
      query: {
        page,
        limit,
        status: params.status || undefined,
        vendorId: params.vendorId || undefined,
        search: params.search?.trim() || undefined,
      },
    },
  });
  if (!response.ok || !data) return { data: [], meta: fallbackMeta };
  return parsePaginatedResult(data, adminReviewSchema, fallbackMeta);
}

export async function getAdminAuditLogs(params: {
  page?: number;
  limit?: number;
  action?: string;
  entityType?: string;
  vendorId?: string;
}): Promise<{ data: readonly AdminAuditLog[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const fallbackMeta = buildFallbackMeta(page, limit);

  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/admin/audit-logs', {
    params: {
      query: {
        page,
        limit,
        action: params.action || undefined,
        entityType: params.entityType || undefined,
        vendorId: params.vendorId || undefined,
      },
    },
  });

  if (!response.ok || !data) return { data: [], meta: fallbackMeta };
  return parsePaginatedResult(data, adminAuditLogSchema, fallbackMeta);
}
