import { revalidatePath } from 'next/cache';

import {
  createServerApiClient,
  type ServerApiClient,
} from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

export interface ApiMutationResponse {
  readonly error?: unknown;
  readonly response: { readonly ok: boolean; readonly status: number };
}

export interface VendorMutationOptions<TResult> {
  readonly vendorId: string;
  readonly permission: string;
  readonly errorMessage: string;
  readonly catchMessage?: string;
  readonly revalidatePaths: readonly string[];
  readonly execute: (client: ServerApiClient) => Promise<ApiMutationResponse>;
  readonly result: TResult;
}

export async function executeVendorMutation<TResult>({
  vendorId,
  permission,
  errorMessage,
  catchMessage,
  revalidatePaths,
  execute,
  result,
}: VendorMutationOptions<TResult>): Promise<ActionResult<TResult>> {
  const access = await requireActionVendorAccess(vendorId, permission);
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId });
    const { error, response } = await execute(client);

    if (!response.ok || error) {
      return err(extractErrorMessage(error, errorMessage), {
        status: response.status,
      });
    }

    for (const path of revalidatePaths) {
      revalidatePath(path);
    }
    return ok(result);
  } catch {
    return err(catchMessage ?? errorMessage);
  }
}
