'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionAuth } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';
import type { AddressItem, CreateAddressInput } from '@/features/checkout/types';
import { validateVendorSlug } from '@/features/account/slug-validation';
import type { MyVendorMembership } from '@/features/account/types';

export async function markNotificationReadAction(
  notificationId: string
): Promise<ActionResult<{ readonly id: string }>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  const id = notificationId.trim();
  if (!id) {
    return err('Invalid notification ID.');
  }

  try {
    const client = await createServerApiClient({ timeoutMs: 15_000 });
    const { error, response } = await client.PATCH('/v1/notifications/{id}/read', {
      params: { path: { id } },
    });

    if (!response.ok || error) {
      return err(
        extractErrorMessage(error, 'Unable to mark notification as read.'),
        { status: response.status }
      );
    }

    revalidatePath('/account/notifications');
    revalidatePath('/', 'layout');
    return ok({ id });
  } catch {
    return err('Unable to update notification. Please try again.');
  }
}

export async function markAllNotificationsReadAction(
  notificationIds: readonly string[]
): Promise<ActionResult<{ readonly succeededIds: readonly string[] }>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  const cleanIds = Array.from(
    new Set(notificationIds.map((id) => id.trim()).filter(Boolean))
  );
  if (cleanIds.length === 0) {
    return ok({ succeededIds: [] });
  }

  try {
    const client = await createServerApiClient({ timeoutMs: 15_000 });
    const { error, response } = await client.PATCH('/v1/notifications/all/read');

    if (!response.ok || error) {
      return err(
        extractErrorMessage(error, 'Unable to mark notifications as read.'),
        { status: response.status }
      );
    }

    revalidatePath('/account/notifications');
    revalidatePath('/', 'layout');
    return ok({ succeededIds: cleanIds });
  } catch {
    return err('Unable to update notifications. Please try again.');
  }
}

export async function requestOrderReturnAction(params: {
  readonly orderId: string;
  readonly idempotencyKey: string;
}): Promise<ActionResult<{ readonly orderId: string }>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  const orderId = params.orderId.trim();
  const idempotencyKey = params.idempotencyKey.trim();

  if (!orderId) {
    return err('Missing order ID.');
  }
  if (!idempotencyKey) {
    return err('Missing idempotency key.');
  }

  try {
    const client = await createServerApiClient({
      idempotencyKey,
      timeoutMs: 15_000,
    });

    const { error, response } = await client.POST('/v1/orders/{id}/return', {
      params: { path: { id: orderId } },
    });

    if (!response.ok || error) {
      return err(
        extractErrorMessage(
          error,
          'Unable to submit return request for this order.'
        ),
        { status: response.status }
      );
    }

    revalidatePath('/account/orders');
    revalidatePath(`/account/orders/${orderId}`);
    return ok({ orderId });
  } catch {
    return err('Unable to submit return request. Please try again.');
  }
}

export async function updateAddressAction(
  addressId: string,
  input: Partial<CreateAddressInput>
): Promise<ActionResult<AddressItem>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  const id = addressId.trim();
  if (!id) {
    return err('Missing address ID.');
  }

  const trimmed = {
    label: input.label !== undefined ? input.label.trim() : undefined,
    fullName: input.fullName !== undefined ? input.fullName.trim() : undefined,
    phone: input.phone !== undefined ? input.phone.trim() : undefined,
    line1: input.line1 !== undefined ? input.line1.trim() : undefined,
    line2: input.line2 !== undefined ? input.line2.trim() : undefined,
    city: input.city !== undefined ? input.city.trim() : undefined,
    state: input.state !== undefined ? input.state.trim() : undefined,
    postalCode:
      input.postalCode !== undefined ? input.postalCode.trim() : undefined,
    country: input.country !== undefined ? input.country.trim() : undefined,
    isDefault: input.isDefault,
  };

  if (
    (trimmed.fullName !== undefined && trimmed.fullName.length === 0) ||
    (trimmed.phone !== undefined && trimmed.phone.length === 0) ||
    (trimmed.line1 !== undefined && trimmed.line1.length === 0) ||
    (trimmed.city !== undefined && trimmed.city.length === 0) ||
    (trimmed.state !== undefined && trimmed.state.length === 0) ||
    (trimmed.postalCode !== undefined && trimmed.postalCode.length === 0) ||
    (trimmed.country !== undefined && trimmed.country.length === 0)
  ) {
    return err('Required address fields cannot be empty.', { status: 400 });
  }

  try {
    const client = await createServerApiClient();
    const { data, error, response } = await client.PATCH('/v1/addresses/{id}', {
      params: { path: { id } },
      body: trimmed,
    });

    if (!response.ok || error || !data || typeof data !== 'object') {
      return err(extractErrorMessage(error, 'Unable to update address.'), {
        status: response.status,
      });
    }

    revalidatePath('/account/addresses');
    revalidatePath('/checkout');
    return ok(data as unknown as AddressItem);
  } catch {
    return err('Unable to update address. Please try again.');
  }
}

export async function deleteAddressAction(
  addressId: string
): Promise<ActionResult<{ readonly id: string }>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  const id = addressId.trim();
  if (!id) {
    return err('Missing address ID.');
  }

  try {
    const client = await createServerApiClient();
    const { error, response } = await client.DELETE('/v1/addresses/{id}', {
      params: { path: { id } },
    });

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to delete address.'), {
        status: response.status,
      });
    }

    revalidatePath('/account/addresses');
    revalidatePath('/checkout');
    return ok({ id });
  } catch {
    return err('Unable to delete address. Please try again.');
  }
}

export async function setDefaultAddressAction(
  addressId: string
): Promise<ActionResult<AddressItem>> {
  return updateAddressAction(addressId, { isDefault: true });
}

export interface ApplyVendorInput {
  readonly name: string;
  readonly slug: string;
  readonly description?: string;
}

export async function applyVendorAction(
  input: ApplyVendorInput
): Promise<ActionResult<MyVendorMembership>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  const name = input.name.trim();
  const slug = input.slug.trim().toLowerCase();
  const description = input.description?.trim() ?? '';

  if (name.length < 2) {
    return err('Store name must be at least 2 characters.', { status: 400 });
  }

  const slugCheck = validateVendorSlug(slug);
  if (!slugCheck.valid) {
    return err(slugCheck.error ?? 'Invalid store slug.', { status: 400 });
  }

  try {
    const client = await createServerApiClient();
    const { data, error, response } = await client.POST('/v1/vendors/apply', {
      body: {
        name,
        slug,
        description: description.length > 0 ? description : undefined,
      },
    });

    if (!response.ok || error) {
      return err(
        extractErrorMessage(error, 'Unable to submit vendor application.'),
        { status: response.status }
      );
    }

    revalidatePath('/account/become-vendor');
    revalidatePath('/', 'layout');

    const record = (data ?? {}) as Record<string, unknown>;
    return ok({
      id: typeof record.id === 'string' ? record.id : 'pending',
      name: typeof record.name === 'string' ? record.name : name,
      slug: typeof record.slug === 'string' ? record.slug : slug,
      description:
        typeof record.description === 'string'
          ? record.description
          : description || null,
      status:
        typeof record.status === 'string' ? record.status : 'pending',
    });
  } catch {
    return err('Unable to submit vendor application. Please try again.');
  }
}
