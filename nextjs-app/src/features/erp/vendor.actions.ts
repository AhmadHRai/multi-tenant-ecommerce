'use server';

import { revalidatePath } from 'next/cache';

import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { setActiveVendorCookie } from '@/shared/auth/cookies';
import { err, ok, type ActionResult } from '@/shared/http/result';

export async function switchActiveVendorAction(
  vendorId: string
): Promise<ActionResult<{ readonly vendorId: string }>> {
  const cleanId = vendorId.trim();
  if (!cleanId) return err('Invalid vendor ID.');

  try {
    const access = await requireActionVendorAccess(cleanId);
    if (!access.ok) return access;

    await setActiveVendorCookie(cleanId);
    revalidatePath('/dashboard', 'layout');
    return ok({ vendorId: cleanId });
  } catch {
    return err('Unable to switch active store.');
  }
}
