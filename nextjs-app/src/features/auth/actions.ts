'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import {
  createServerApiClient,
  type ServerApiClient,
} from '@/shared/api/client';
import {
  GUEST_ID_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from '@/shared/auth/cookie-names';
import {
  clearAccessTokenCookie,
  clearActiveVendorCookie,
  clearGuestIdCookie,
  clearRefreshTokenCookie,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from '@/shared/auth/cookies';
import { PLATFORM_ROLES, type PlatformRole } from '@/shared/auth/session';
import { normalizeApiError } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from '@/features/auth/schemas';

const authResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  user: z.object({
    id: z.string(),
    email: z.string().email(),
    name: z.string(),
    platformRole: z.enum(PLATFORM_ROLES).optional(),
    role: z.enum(PLATFORM_ROLES).optional(),
  }),
  cartMergeWarnings: z.array(z.string()).optional(),
});

const mergeResponseSchema = z.object({
  warnings: z.array(z.string()).optional(),
});

export interface AuthActionSuccess {
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly name: string;
    readonly platformRole: PlatformRole;
  };
  readonly mergeWarnings: readonly string[];
}

interface AuthMutationResult {
  readonly data?: unknown;
  readonly error?: unknown;
  readonly response: Response;
}

async function mergeGuestCartIfPresent(accessToken: string): Promise<string[]> {
  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_ID_COOKIE)?.value;
  if (!guestId) return [];

  const warnings: string[] = [];
  let shouldClearGuestCookie = false;

  try {
    const authedApi = await createServerApiClient({
      accessToken,
      guestId: null,
      vendorId: null,
      skipCookies: true,
    });
    const { data, response } = await authedApi.POST('/v1/cart/merge', {
      body: { guestId },
    });

    if (response.ok) {
      shouldClearGuestCookie = true;
      if (data) {
        const parsedMerge = mergeResponseSchema.safeParse(data);
        if (parsedMerge.success && parsedMerge.data.warnings) {
          warnings.push(...parsedMerge.data.warnings);
        }
      }
    } else if (response.status === 400 || response.status === 404) {
      // Invalid or nonexistent guest cart — safe to clear stale cookie
      shouldClearGuestCookie = true;
    }
  } catch {
    // Transient network error: keep guest_id so cart merge can be retried later
  }

  if (shouldClearGuestCookie) {
    await clearGuestIdCookie();
  }

  return warnings;
}

async function submitAuthMutation<TInput>(options: {
  readonly input: TInput;
  readonly schema: z.ZodType<TInput>;
  readonly invalidResponseMessage: string;
  readonly networkErrorMessage: string;
  readonly execute: (
    api: ServerApiClient,
    parsedData: TInput
  ) => Promise<AuthMutationResult>;
}): Promise<ActionResult<AuthActionSuccess>> {
  const parsed = options.schema.safeParse(options.input);
  if (!parsed.success) {
    const fieldErrors: Record<string, readonly string[]> = {};
    for (const [key, messages] of Object.entries(
      parsed.error.flatten().fieldErrors
    )) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[key] = messages;
      }
    }
    return err('Please fix the highlighted fields.', {
      status: 400,
      fieldErrors,
    });
  }

  try {
    const api = await createServerApiClient({
      accessToken: null,
      guestId: null,
      vendorId: null,
      skipCookies: true,
    });

    const { data, error, response } = await options.execute(api, parsed.data);

    if (!response.ok || !data) {
      const apiErr = normalizeApiError(response.status, error);
      return err(apiErr.message, { status: apiErr.status });
    }

    const authPayload = authResponseSchema.safeParse(data);
    if (!authPayload.success) {
      return err(options.invalidResponseMessage, {
        status: 502,
      });
    }

    await setAccessTokenCookie(authPayload.data.access_token);
    if (authPayload.data.refresh_token) {
      await setRefreshTokenCookie(authPayload.data.refresh_token);
    }
    await clearActiveVendorCookie();
    const mergeWarnings = await mergeGuestCartIfPresent(
      authPayload.data.access_token
    );

    const platformRole: PlatformRole =
      authPayload.data.user.platformRole ??
      authPayload.data.user.role ??
      'buyer';

    return ok({
      user: {
        id: authPayload.data.user.id,
        email: authPayload.data.user.email,
        name: authPayload.data.user.name,
        platformRole,
      },
      mergeWarnings,
    });
  } catch {
    return err(options.networkErrorMessage, {
      status: 503,
    });
  }
}

export async function loginAction(
  input: LoginInput
): Promise<ActionResult<AuthActionSuccess>> {
  return submitAuthMutation({
    input,
    schema: loginSchema,
    invalidResponseMessage: 'Unexpected authentication response from server.',
    networkErrorMessage:
      'Unable to reach the authentication service. Please try again.',
    execute: (api, data) =>
      api.POST('/v1/auth/login', {
        body: {
          email: data.email,
          password: data.password,
          platform: 'web',
        },
      }),
  });
}

export async function registerAction(
  input: RegisterInput
): Promise<ActionResult<AuthActionSuccess>> {
  return submitAuthMutation({
    input,
    schema: registerSchema,
    invalidResponseMessage: 'Unexpected registration response from server.',
    networkErrorMessage:
      'Unable to reach the registration service. Please try again.',
    execute: (api, data) =>
      api.POST('/v1/auth/register', {
        body: {
          name: data.name,
          email: data.email,
          password: data.password,
          platform: 'web',
        },
      }),
  });
}

export async function logoutAction(): Promise<never> {
  try {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
    if (refreshToken) {
      const api = await createServerApiClient();
      await api.POST('/v1/auth/logout', {
        body: { refresh_token: refreshToken },
      });
    }
  } catch {
    // Best-effort server revocation
  }

  await Promise.all([
    clearAccessTokenCookie(),
    clearRefreshTokenCookie(),
    clearActiveVendorCookie(),
  ]);
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput
): Promise<ActionResult<{ readonly message: string }>> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return err(
      parsed.error.issues[0]?.message ?? 'Please enter a valid email address.',
      { status: 400 }
    );
  }

  try {
    const api = await createServerApiClient({
      accessToken: null,
      guestId: null,
      vendorId: null,
      skipCookies: true,
    });
    const { data, error, response } = await api.POST('/v1/auth/forgot-password', {
      body: { email: parsed.data.email },
    });

    if (!response.ok) {
      const apiErr = normalizeApiError(response.status, error);
      return err(apiErr.message, { status: apiErr.status });
    }

    const message =
      data &&
      typeof data === 'object' &&
      'message' in data &&
      typeof data.message === 'string'
        ? data.message
        : 'If an account exists for that email, a password reset link has been sent.';
    return ok({ message });
  } catch {
    return err(
      'Unable to reach the authentication service. Please try again.',
      { status: 503 }
    );
  }
}

export async function resetPasswordAction(
  input: ResetPasswordInput
): Promise<ActionResult<{ readonly message: string }>> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, readonly string[]> = {};
    for (const [key, messages] of Object.entries(
      parsed.error.flatten().fieldErrors
    )) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[key] = messages;
      }
    }
    return err('Please fix the highlighted fields.', {
      status: 400,
      fieldErrors,
    });
  }

  try {
    const api = await createServerApiClient({
      accessToken: null,
      guestId: null,
      vendorId: null,
      skipCookies: true,
    });
    const { data, error, response } = await api.POST('/v1/auth/reset-password', {
      body: {
        token: parsed.data.token,
        newPassword: parsed.data.newPassword,
      },
    });

    if (!response.ok) {
      const apiErr = normalizeApiError(response.status, error);
      return err(apiErr.message, { status: apiErr.status });
    }

    const message =
      data &&
      typeof data === 'object' &&
      'message' in data &&
      typeof data.message === 'string'
        ? data.message
        : 'Your password has been reset. You can now sign in.';
    return ok({ message });
  } catch {
    return err(
      'Unable to reach the authentication service. Please try again.',
      { status: 503 }
    );
  }
}
