'use server';

import { revalidatePath } from 'next/cache';
import { createServerApiClient } from '@/shared/api/client';
import { getSession } from '@/shared/auth/session';
import { extractErrorMessage } from '@/shared/http/errors';
import { unwrapPaginatedList } from '@/shared/http/paged';
import { err, ok, type ActionResult } from '@/shared/http/result';
import type {
  ProductItem,
  ProductReviewItem,
  WishlistEntry,
} from '@/features/catalog/types';

export async function addToWishlistAction(
  productVariantId: string
): Promise<ActionResult<readonly WishlistEntry[]>> {
  const session = await getSession();
  if (!session) {
    return err('Sign in to save items to your wishlist.', { status: 401 });
  }

  try {
    const client = await createServerApiClient();
    const { error, response } = await client.POST('/v1/wishlist', {
      body: { productVariantId },
    });
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Could not add item to wishlist.'), {
        status: response.status,
      });
    }

    const refreshed = await client.GET('/v1/wishlist', {
      params: { query: { limit: 100 } },
    });
    if (!refreshed.response.ok || refreshed.error || !refreshed.data) {
      return err('Wishlist updated, but failed to refresh items. Please reload.');
    }
    const items = unwrapPaginatedList<WishlistEntry>(refreshed.data);
    revalidatePath('/wishlist');
    return ok(items);
  } catch {
    return err('Unable to update wishlist.');
  }
}

export async function removeFromWishlistAction(
  productVariantId: string
): Promise<ActionResult<readonly WishlistEntry[]>> {
  const session = await getSession();
  if (!session) {
    return err('Sign in to manage your wishlist.', { status: 401 });
  }

  try {
    const client = await createServerApiClient();
    const { error, response } = await client.DELETE('/v1/wishlist/{variantId}', {
      params: { path: { variantId: productVariantId } },
    });
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Could not remove item from wishlist.'), {
        status: response.status,
      });
    }

    const refreshed = await client.GET('/v1/wishlist', {
      params: { query: { limit: 100 } },
    });
    if (!refreshed.response.ok || refreshed.error || !refreshed.data) {
      return err('Wishlist updated, but failed to refresh items. Please reload.');
    }
    const items = unwrapPaginatedList<WishlistEntry>(refreshed.data);
    revalidatePath('/wishlist');
    return ok(items);
  } catch {
    return err('Unable to update wishlist.');
  }
}

export interface UpsertReviewInput {
  readonly productId: string;
  readonly orderItemId: string;
  readonly rating: number;
  readonly title?: string;
  readonly body?: string;
}

export async function upsertReviewAction(
  input: UpsertReviewInput
): Promise<ActionResult<ProductReviewItem>> {
  const session = await getSession();
  if (!session) {
    return err('Please sign in to submit a review.', { status: 401 });
  }

  try {
    const client = await createServerApiClient();
    const { data, error, response } = await client.POST('/v1/reviews', {
      body: {
        productId: input.productId,
        orderItemId: input.orderItemId,
        rating: input.rating,
        title: input.title?.trim() || undefined,
        body: input.body?.trim() || undefined,
      },
    });
    if (!response.ok || error || !data) {
      return err(extractErrorMessage(error, 'Could not submit your review.'), {
        status: response.status,
      });
    }

    revalidatePath(`/product/${input.productId}`);
    return ok(data as unknown as ProductReviewItem);
  } catch {
    return err('Unable to submit your review. Please try again.');
  }
}

export interface FetchProductsByIdsResult {
  readonly products: readonly ProductItem[];
  readonly notFoundIds: readonly string[];
}

export async function fetchProductsByIdsAction(
  ids: readonly string[]
): Promise<ActionResult<FetchProductsByIdsResult>> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean))).slice(0, 4);
  if (uniqueIds.length === 0) {
    return ok({ products: [], notFoundIds: [] });
  }

  try {
    const client = await createServerApiClient({ skipCookies: true });
    const products: ProductItem[] = [];
    const notFoundIds: string[] = [];
    let hadTransientError = false;

    await Promise.all(
      uniqueIds.map(async (id) => {
        try {
          const { data, error, response } = await client.GET('/v1/products/{id}', {
            params: { path: { id } },
          });
          if (response.status === 404) {
            notFoundIds.push(id);
            return;
          }
          if (!response.ok || error || !data) {
            hadTransientError = true;
            return;
          }
          products.push(data as unknown as ProductItem);
        } catch {
          hadTransientError = true;
        }
      })
    );

    if (products.length === 0 && hadTransientError) {
      return err('Unable to load compared products.');
    }

    return ok({ products, notFoundIds });
  } catch {
    return err('Unable to load compared products.');
  }
}
