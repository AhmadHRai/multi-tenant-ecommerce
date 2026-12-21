'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

export async function inviteVendorMemberAction(params: {
  readonly vendorId: string;
  readonly email: string;
  readonly roleId: string;
}): Promise<ActionResult<{ readonly email: string }>> {
  const access = await requireActionVendorAccess(params.vendorId, 'team:manage');
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.POST(
      '/v1/vendors/{vendorId}/members',
      {
        params: { path: { vendorId: params.vendorId } },
        body: {
          email: params.email.trim().toLowerCase(),
          roleId: params.roleId,
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to invite member.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/team');
    return ok({ email: params.email.trim().toLowerCase() });
  } catch {
    return err('Unable to invite member.');
  }
}

export async function updateVendorMemberAction(params: {
  readonly vendorId: string;
  readonly memberId: string;
  readonly roleId?: string;
  readonly status?: 'active' | 'invited' | 'suspended';
}): Promise<ActionResult<{ readonly memberId: string }>> {
  const access = await requireActionVendorAccess(params.vendorId, 'team:manage');
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH(
      '/v1/vendors/{vendorId}/members/{memberId}',
      {
        params: {
          path: { vendorId: params.vendorId, memberId: params.memberId },
        },
        body: {
          roleId: params.roleId,
          status: params.status,
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to update member.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/team');
    return ok({ memberId: params.memberId });
  } catch {
    return err('Unable to update member.');
  }
}

export async function removeVendorMemberAction(params: {
  readonly vendorId: string;
  readonly memberId: string;
}): Promise<ActionResult<{ readonly memberId: string }>> {
  const access = await requireActionVendorAccess(params.vendorId, 'team:manage');
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.DELETE(
      '/v1/vendors/{vendorId}/members/{memberId}',
      {
        params: {
          path: { vendorId: params.vendorId, memberId: params.memberId },
        },
      }
    );
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to remove member.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/team');
    return ok({ memberId: params.memberId });
  } catch {
    return err('Unable to remove member.');
  }
}
