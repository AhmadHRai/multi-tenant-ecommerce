'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

const MAX_BULK_PRODUCTS = 50;
const BULK_CONCURRENCY = 5;

export interface ProductVariantPayload {
  readonly id?: string;
  readonly sku: string;
  readonly barcode?: string | null;
  readonly price: number;
  readonly compareAtPrice?: number | null;
  readonly costPrice?: number;
  readonly trackInventory?: boolean;
  readonly stock?: number;
  readonly attributes?: Record<string, string>;
  readonly isDefault?: boolean;
}

export interface ProductImagePayload {
  readonly id?: string;
  readonly url: string;
  readonly order: number;
  readonly variantSku?: string;
}

export interface SaveProductInput {
  readonly vendorId: string;
  readonly productId?: string;
  readonly categoryId: string;
  readonly title: string;
  readonly description: string;
  readonly specifications?: string;
  readonly basePrice?: number;
  readonly fastDelivery?: boolean;
  readonly freeShipping?: boolean;
  readonly status: 'draft' | 'published' | 'archived';
  readonly variants: readonly ProductVariantPayload[];
  readonly images: readonly ProductImagePayload[];
}

export async function createProductAction(
  input: SaveProductInput
): Promise<ActionResult<{ readonly id: string }>> {
  const access = await requireActionVendorAccess(input.vendorId, 'catalog:write');
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: input.vendorId });
    const { data, error, response } = await client.POST(
      '/v1/vendors/{vendorId}/products',
      {
        params: { path: { vendorId: input.vendorId } },
        body: {
          categoryId: input.categoryId,
          title: input.title.trim(),
          description: input.description.trim(),
          specifications: input.specifications?.trim() || undefined,
          basePrice: input.basePrice,
          fastDelivery: input.fastDelivery ?? false,
          freeShipping: input.freeShipping ?? false,
          status: input.status,
          variants: input.variants.map((v) => ({
            sku: v.sku.trim(),
            barcode: v.barcode ?? undefined,
            price: v.price,
            compareAtPrice: v.compareAtPrice ?? undefined,
            costPrice: v.costPrice,
            trackInventory: v.trackInventory ?? true,
            stock: v.stock ?? 0,
            attributes: v.attributes,
            isDefault: v.isDefault,
          })),
          images: input.images.map((img, index) => ({
            url: img.url.trim(),
            order: index,
            variantSku: img.variantSku?.trim() || undefined,
          })),
        },
      }
    );

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to create product.'), {
        status: response.status,
      });
    }

    const createdId =
      data && typeof data === 'object' && 'id' in data && typeof data.id === 'string'
        ? data.id
        : '';
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/inventory');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ id: createdId });
  } catch {
    return err('Unable to create product. Please try again.');
  }
}

export async function updateProductAction(
  input: SaveProductInput & { readonly productId: string }
): Promise<ActionResult<{ readonly id: string }>> {
  const access = await requireActionVendorAccess(input.vendorId, 'catalog:write');
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: input.vendorId });
    const { error, response } = await client.PUT(
      '/v1/vendors/{vendorId}/products/{id}',
      {
        params: { path: { vendorId: input.vendorId, id: input.productId } },
        body: {
          categoryId: input.categoryId,
          title: input.title.trim(),
          description: input.description.trim(),
          specifications: input.specifications?.trim() || undefined,
          basePrice: input.basePrice,
          fastDelivery: input.fastDelivery ?? false,
          freeShipping: input.freeShipping ?? false,
          status: input.status,
          variants: input.variants.map((v) => ({
            sku: v.sku.trim(),
            barcode: v.barcode ?? undefined,
            price: v.price,
            compareAtPrice: v.compareAtPrice ?? undefined,
            costPrice: v.costPrice,
            trackInventory: v.trackInventory ?? true,
            stock: v.stock ?? 0,
            attributes: v.attributes,
            isDefault: v.isDefault,
          })),
          images: input.images.map((img, index) => ({
            url: img.url.trim(),
            order: index,
            variantSku: img.variantSku?.trim() || undefined,
          })),
        },
      }
    );

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to update product.'), {
        status: response.status,
      });
    }

    revalidatePath('/dashboard/products');
    revalidatePath(`/dashboard/products/${input.productId}/edit`);
    revalidatePath('/dashboard/inventory');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath(`/product/${input.productId}`);
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ id: input.productId });
  } catch {
    return err('Unable to update product. Please try again.');
  }
}

export async function bulkUpdateProductStatusAction(params: {
  readonly vendorId: string;
  readonly productIds: readonly string[];
  readonly status: 'draft' | 'published' | 'archived';
}): Promise<ActionResult<{ readonly updated: number }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'catalog:write'
  );
  if (!access.ok) return access;

  const uniqueIds = Array.from(
    new Set(params.productIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    return err('Select at least one product.');
  }
  if (uniqueIds.length > MAX_BULK_PRODUCTS) {
    return err(`You can update at most ${MAX_BULK_PRODUCTS} products at once.`, {
      status: 400,
    });
  }

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    let updated = 0;

    for (let i = 0; i < uniqueIds.length; i += BULK_CONCURRENCY) {
      const batch = uniqueIds.slice(i, i + BULK_CONCURRENCY);
      const results = await Promise.all(
        batch.map((id) =>
          client.PUT('/v1/vendors/{vendorId}/products/{id}', {
            params: { path: { vendorId: params.vendorId, id } },
            body: { status: params.status },
          })
        )
      );
      updated += results.filter((r) => r.response.ok && !r.error).length;
    }

    if (updated === 0) {
      return err('Unable to update selected products.');
    }

    revalidatePath('/dashboard/products');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ updated });
  } catch {
    return err('Unable to update selected products.');
  }
}

export async function deleteProductAction(params: {
  readonly vendorId: string;
  readonly productId: string;
}): Promise<ActionResult<{ readonly productId: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'catalog:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.DELETE(
      '/v1/vendors/{vendorId}/products/{id}',
      {
        params: { path: { vendorId: params.vendorId, id: params.productId } },
      }
    );

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to archive product.'), {
        status: response.status,
      });
    }

    revalidatePath('/dashboard/products');
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath(`/product/${params.productId}`);
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ productId: params.productId });
  } catch {
    return err('Unable to archive product.');
  }
}
