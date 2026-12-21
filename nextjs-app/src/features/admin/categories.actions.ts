'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { idSchema, slugSchema } from '@/features/admin/action-helpers';
import { createServerApiClient } from '@/shared/api/client';
import { requirePlatformRole } from '@/shared/auth/guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters')
    .max(100),
  slug: slugSchema.optional(),
  parentId: z.string().trim().min(1).optional(),
});

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: slugSchema.optional(),
  parentId: z.string().trim().min(1).nullable().optional(),
});

const createAttributeSchema = z.object({
  name: z.string().trim().min(1, 'Attribute name is required').max(80),
});

export async function createCategoryAction(input: {
  name: string;
  slug?: string;
  parentId?: string;
}): Promise<ActionResult<{ name: string }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsed = createCategorySchema.safeParse({
    name: input.name,
    slug: input.slug?.trim() || undefined,
    parentId: input.parentId?.trim() || undefined,
  });
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid category details');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.POST('/v1/categories', {
      body: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        parentId: parsed.data.parentId,
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to create category'));
    }

    revalidatePath('/admin/categories');
    revalidatePath('/dashboard/products', 'layout');
    revalidatePath('/', 'layout');
    return ok({ name: parsed.data.name });
  } catch {
    return err('Unable to create category. Please try again.');
  }
}

export async function updateCategoryAction(
  id: string,
  input: {
    name?: string;
    slug?: string;
    parentId?: string | null;
  }
): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsedId = idSchema.safeParse(id);
  const parsed = updateCategorySchema.safeParse({
    name: input.name?.trim() || undefined,
    slug: input.slug?.trim() || undefined,
    parentId:
      input.parentId === null ? null : input.parentId?.trim() || undefined,
  });
  if (!parsedId.success || !parsed.success) {
    return err(
      parsed.success
        ? 'Invalid category ID'
        : (parsed.error.issues[0]?.message ?? 'Invalid category update')
    );
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.PATCH('/v1/categories/{id}', {
      params: { path: { id: parsedId.data } },
      body: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        ...(parsed.data.parentId !== undefined
          ? { parentId: parsed.data.parentId }
          : {}),
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to update category'));
    }

    revalidatePath('/admin/categories');
    revalidatePath('/dashboard/products', 'layout');
    revalidatePath('/', 'layout');
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to update category. Please try again.');
  }
}

export async function deleteCategoryAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return err('Invalid category ID');

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.DELETE('/v1/categories/{id}', {
      params: { path: { id: parsedId.data } },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to delete category'));
    }

    revalidatePath('/admin/categories');
    revalidatePath('/dashboard/products', 'layout');
    revalidatePath('/', 'layout');
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to delete category. Please try again.');
  }
}

export async function createAttributeAction(
  name: string
): Promise<ActionResult<{ name: string }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsed = createAttributeSchema.safeParse({ name });
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid attribute name');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.POST('/v1/attributes', {
      body: { name: parsed.data.name },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to create attribute'));
    }

    revalidatePath('/admin/categories');
    revalidatePath('/dashboard/products', 'layout');
    revalidatePath('/', 'layout');
    return ok({ name: parsed.data.name });
  } catch {
    return err('Unable to create attribute. Please try again.');
  }
}

export async function deleteAttributeAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return err('Invalid attribute ID');

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.DELETE('/v1/attributes/{id}', {
      params: { path: { id: parsedId.data } },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to delete attribute'));
    }

    revalidatePath('/admin/categories');
    revalidatePath('/dashboard/products', 'layout');
    revalidatePath('/', 'layout');
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to delete attribute. Please try again.');
  }
}
