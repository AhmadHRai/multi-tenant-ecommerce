'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { idSchema, reasonSchema } from '@/features/admin/action-helpers';
import {
  assignableUserStatusSchema,
  platformRoleSchema,
  type AdminPlatformRole,
  type AssignableUserStatus,
} from '@/features/admin/types';
import { createServerApiClient } from '@/shared/api/client';
import { requirePlatformRole } from '@/shared/auth/guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

const createUserSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  name: z.string().trim().min(1, 'Name is required').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  platformRole: platformRoleSchema,
});

const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().optional(),
  platformRole: platformRoleSchema.optional(),
  status: assignableUserStatusSchema.optional(),
  suspensionReason: reasonSchema,
});

const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function createUserAction(input: {
  email: string;
  name: string;
  password: string;
  platformRole: AdminPlatformRole;
}): Promise<ActionResult<{ email: string }>> {
  await requirePlatformRole(['platform_admin']);
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid user details');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.POST('/v1/admin/users', {
      body: {
        email: parsed.data.email,
        name: parsed.data.name,
        password: parsed.data.password,
        platformRole: parsed.data.platformRole,
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to create user'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/users');
    return ok({ email: parsed.data.email });
  } catch {
    return err('Unable to create user. Please try again.');
  }
}

export async function updateUserAction(
  userId: string,
  input: {
    name?: string;
    email?: string;
    platformRole?: AdminPlatformRole;
    status?: AssignableUserStatus;
    suspensionReason?: string;
  }
): Promise<ActionResult<{ id: string }>> {
  const actor = await requirePlatformRole(['platform_admin']);
  const parsedId = idSchema.safeParse(userId);
  const parsed = updateUserSchema.safeParse(input);
  if (!parsedId.success || !parsed.success) {
    return err(
      parsed.success
        ? 'Invalid user ID'
        : (parsed.error.issues[0]?.message ?? 'Invalid user update')
    );
  }

  if (actor.id === parsedId.data) {
    if (parsed.data.status === 'suspended') {
      return err('You cannot suspend your own administrator account');
    }
    if (
      parsed.data.platformRole !== undefined &&
      parsed.data.platformRole !== 'platform_admin'
    ) {
      return err('You cannot demote your own administrator role');
    }
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.PATCH('/v1/admin/users/{id}', {
      params: { path: { id: parsedId.data } },
      body: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
        ...(parsed.data.platformRole !== undefined
          ? { platformRole: parsed.data.platformRole }
          : {}),
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...(parsed.data.suspensionReason !== undefined
          ? { suspensionReason: parsed.data.suspensionReason || undefined }
          : {}),
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to update user'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/users');
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to update user. Please try again.');
  }
}

export async function resetUserPasswordAction(
  userId: string,
  password: string
): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin']);
  const parsedId = idSchema.safeParse(userId);
  const parsed = resetPasswordSchema.safeParse({ password });
  if (!parsedId.success || !parsed.success) {
    return err(
      parsed.success
        ? 'Invalid user ID'
        : (parsed.error.issues[0]?.message ?? 'Invalid password')
    );
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.PATCH('/v1/admin/users/{id}/password', {
      params: { path: { id: parsedId.data } },
      body: { password: parsed.data.password },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to reset password'));
    }

    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to reset password. Please try again.');
  }
}

export async function deleteUserAction(
  userId: string
): Promise<ActionResult<{ id: string }>> {
  const actor = await requirePlatformRole(['platform_admin']);
  const parsedId = idSchema.safeParse(userId);
  if (!parsedId.success) return err('Invalid user ID');
  if (actor.id === parsedId.data) {
    return err('You cannot delete your own administrator account');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.DELETE('/v1/admin/users/{id}', {
      params: { path: { id: parsedId.data } },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to delete user'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/users');
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to delete user. Please try again.');
  }
}
