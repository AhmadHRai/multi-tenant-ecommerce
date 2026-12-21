'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';
import type {
  AnnouncementBarConfig,
  StoreSectionType,
  VendorSocialLinks,
} from '@/features/erp/storefront-builder/types';

export async function updateVendorThemeAction(params: {
  readonly vendorId: string;
  readonly themeName: string;
  readonly mode: 'light' | 'dark';
  readonly announcementBar?: AnnouncementBarConfig;
}): Promise<ActionResult<{ readonly saved: true }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH('/v1/vendors/{vendorId}/theme', {
      params: { path: { vendorId: params.vendorId } },
      body: {
        themeName: params.themeName as 'default',
        mode: params.mode,
        announcementBar: params.announcementBar,
      },
    });
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to save theme.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ saved: true });
  } catch {
    return err('Unable to save theme.');
  }
}

export async function updateSocialLinksAction(params: {
  readonly vendorId: string;
  readonly socialLinks: VendorSocialLinks;
}): Promise<ActionResult<{ readonly saved: true }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH(
      '/v1/vendors/{vendorId}/social-links',
      {
        params: { path: { vendorId: params.vendorId } },
        body: {
          instagram: params.socialLinks.instagram?.trim() ?? '',
          twitter: params.socialLinks.twitter?.trim() ?? '',
          facebook: params.socialLinks.facebook?.trim() ?? '',
          tiktok: params.socialLinks.tiktok?.trim() ?? '',
          youtube: params.socialLinks.youtube?.trim() ?? '',
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to save social links.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ saved: true });
  } catch {
    return err('Unable to save social links.');
  }
}

export async function updatePoliciesAction(params: {
  readonly vendorId: string;
  readonly returnPolicy?: string | null;
  readonly shippingPolicy?: string | null;
}): Promise<ActionResult<{ readonly saved: true }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH(
      '/v1/vendors/{vendorId}/policies',
      {
        params: { path: { vendorId: params.vendorId } },
        body: {
          ...(params.returnPolicy !== undefined
            ? { returnPolicy: params.returnPolicy?.trim() ?? '' }
            : {}),
          ...(params.shippingPolicy !== undefined
            ? { shippingPolicy: params.shippingPolicy?.trim() ?? '' }
            : {}),
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to save policies.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ saved: true });
  } catch {
    return err('Unable to save policies.');
  }
}

export async function createSectionAction(params: {
  readonly vendorId: string;
  readonly type: StoreSectionType;
  readonly title?: string;
  readonly isVisible?: boolean;
  readonly config: Record<string, unknown>;
}): Promise<ActionResult<{ readonly created: true }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.POST(
      '/v1/vendors/{vendorId}/sections',
      {
        params: { path: { vendorId: params.vendorId } },
        body: {
          type: params.type,
          title: params.title?.trim() || undefined,
          isVisible: params.isVisible ?? true,
          config: params.config,
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to create section.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ created: true });
  } catch {
    return err('Unable to create section.');
  }
}

export async function updateSectionAction(params: {
  readonly vendorId: string;
  readonly sectionId: string;
  readonly title?: string;
  readonly isVisible?: boolean;
  readonly config?: Record<string, unknown>;
}): Promise<ActionResult<{ readonly sectionId: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH(
      '/v1/vendors/{vendorId}/sections/{sectionId}',
      {
        params: {
          path: { vendorId: params.vendorId, sectionId: params.sectionId },
        },
        body: {
          title: params.title !== undefined ? params.title.trim() : undefined,
          isVisible: params.isVisible,
          config: params.config,
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to update section.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ sectionId: params.sectionId });
  } catch {
    return err('Unable to update section.');
  }
}

export async function deleteSectionAction(params: {
  readonly vendorId: string;
  readonly sectionId: string;
}): Promise<ActionResult<{ readonly sectionId: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.DELETE(
      '/v1/vendors/{vendorId}/sections/{sectionId}',
      {
        params: {
          path: { vendorId: params.vendorId, sectionId: params.sectionId },
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to delete section.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ sectionId: params.sectionId });
  } catch {
    return err('Unable to delete section.');
  }
}

export async function reorderSectionsAction(params: {
  readonly vendorId: string;
  readonly sectionIds: readonly string[];
}): Promise<ActionResult<{ readonly reordered: true }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'storefront:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.POST(
      '/v1/vendors/{vendorId}/sections/reorder',
      {
        params: { path: { vendorId: params.vendorId } },
        body: { sectionIds: [...params.sectionIds] },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to reorder sections.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/storefront');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ reordered: true });
  } catch {
    return err('Unable to reorder sections.');
  }
}
