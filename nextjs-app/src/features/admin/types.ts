import { z } from 'zod';

export const platformRoleSchema = z.enum([
  'buyer',
  'platform_support',
  'platform_ops',
  'platform_admin',
]);
export type AdminPlatformRole = z.infer<typeof platformRoleSchema>;

export const userStatusSchema = z.enum(['active', 'suspended', 'deleted']);
export type AdminUserStatus = z.infer<typeof userStatusSchema>;

export const assignableUserStatusSchema = z.enum(['active', 'suspended']);
export type AssignableUserStatus = z.infer<typeof assignableUserStatusSchema>;

export const vendorStatusSchema = z.enum([
  'pending',
  'active',
  'suspended',
  'deleted',
]);
export type AdminVendorStatus = z.infer<typeof vendorStatusSchema>;

export const assignableVendorStatusSchema = z.enum([
  'pending',
  'active',
  'suspended',
]);
export type AssignableVendorStatus = z.infer<typeof assignableVendorStatusSchema>;

export const productStatusSchema = z.enum([
  'draft',
  'published',
  'archived',
  'suspended',
]);
export type AdminProductStatus = z.infer<typeof productStatusSchema>;

export const adminAssignableProductStatusSchema = z.enum([
  'published',
  'archived',
  'suspended',
]);
export type AdminAssignableProductStatus = z.infer<
  typeof adminAssignableProductStatusSchema
>;

export const reviewStatusSchema = z.enum(['published', 'flagged', 'removed']);
export type AdminReviewStatus = z.infer<typeof reviewStatusSchema>;

export const adminOverviewSchema = z.object({
  totalGmv: z.number(),
  totalOrders: z.number(),
  vendorsByStatus: z.object({
    pending: z.number(),
    active: z.number(),
    suspended: z.number(),
    deleted: z.number(),
  }),
  usersByRole: z.object({
    buyer: z.number(),
    platform_support: z.number(),
    platform_ops: z.number(),
    platform_admin: z.number(),
  }),
  suspendedProductsCount: z.number().optional().default(0),
  flaggedReviewsCount: z.number().optional().default(0),
});
export type AdminOverview = z.infer<typeof adminOverviewSchema>;

export const adminVendorSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable().optional(),
  status: vendorStatusSchema,
  suspensionReason: z.string().nullable().optional(),
  suspendedAt: z.string().nullable().optional(),
  flatShippingFee: z.union([z.number(), z.string()]).optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  inFlightOrdersCount: z.number().optional(),
  _count: z
    .object({
      products: z.number().optional(),
      orders: z.number().optional(),
      members: z.number().optional(),
    })
    .optional(),
});
export type AdminVendor = z.infer<typeof adminVendorSchema>;

export const adminUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable().optional(),
  platformRole: platformRoleSchema,
  status: userStatusSchema,
  suspensionReason: z.string().nullable().optional(),
  suspendedAt: z.string().nullable().optional(),
  deletedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminProductVariantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  price: z.union([z.number(), z.string()]),
  compareAtPrice: z.union([z.number(), z.string()]).nullable().optional(),
  costPrice: z.union([z.number(), z.string()]).optional(),
  trackInventory: z.boolean().optional(),
  stock: z.number(),
  isDefault: z.boolean().optional(),
  attributes: z.record(z.unknown()).nullable().optional(),
});
export type AdminProductVariant = z.infer<typeof adminProductVariantSchema>;

export const adminProductImageSchema = z.object({
  id: z.string(),
  url: z.string(),
  order: z.number().optional(),
  variantId: z.string().nullable().optional(),
});

export const adminProductSchema = z.object({
  id: z.string(),
  vendorId: z.string(),
  categoryId: z.string(),
  title: z.string(),
  description: z.string(),
  specifications: z.string().nullable().optional(),
  status: productStatusSchema,
  moderationReason: z.string().nullable().optional(),
  moderatedAt: z.string().nullable().optional(),
  moderatedById: z.string().nullable().optional(),
  basePrice: z.union([z.number(), z.string()]).nullable().optional(),
  fastDelivery: z.boolean().optional(),
  freeShipping: z.boolean().optional(),
  avgRating: z.number().optional(),
  reviewCount: z.number().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  vendor: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    status: vendorStatusSchema,
    logoUrl: z.string().nullable().optional(),
  }),
  category: z.object({
    id: z.string().optional(),
    name: z.string(),
    slug: z.string(),
  }),
  images: z.array(adminProductImageSchema).default([]),
  variants: z.array(adminProductVariantSchema).default([]),
  moderatedBy: z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
    })
    .nullable()
    .optional(),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

export const paginationMetaSchema = z.object({
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number(),
});
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export interface AdminCategoryNode {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly parentId: string | null;
  readonly children: readonly AdminCategoryNode[];
}

export const adminCategoryNodeSchema: z.ZodType<
  AdminCategoryNode,
  z.ZodTypeDef,
  unknown
> = z.lazy(() =>
  z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    parentId: z
      .string()
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    children: z
      .array(adminCategoryNodeSchema)
      .optional()
      .transform((v) => v ?? []),
  })
);

export const adminAttributeSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string().optional(),
});
export type AdminAttribute = z.infer<typeof adminAttributeSchema>;

export const adminReviewSchema = z.object({
  id: z.string(),
  rating: z.number(),
  title: z.string().nullable().optional(),
  body: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
  status: reviewStatusSchema,
  moderatedByPlatform: z.boolean().optional(),
  moderationReason: z.string().nullable().optional(),
  moderatedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  user: z
    .object({
      id: z.string(),
      name: z.string().nullable().optional(),
      email: z.string().optional(),
    })
    .optional(),
  product: z
    .object({
      id: z.string(),
      title: z.string(),
      vendorId: z.string().optional(),
      vendor: z
        .object({
          id: z.string(),
          name: z.string(),
          slug: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});
export type AdminReview = z.infer<typeof adminReviewSchema>;

export const adminAuditLogSchema = z.object({
  id: z.string(),
  actorId: z.string(),
  vendorId: z.string().nullable().optional(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
  ipAddress: z.string().nullable().optional(),
  createdAt: z.string(),
  actor: z
    .object({
      id: z.string(),
      email: z.string(),
      name: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});
export type AdminAuditLog = z.infer<typeof adminAuditLogSchema>;
