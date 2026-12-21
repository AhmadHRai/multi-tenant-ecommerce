'use server';

import { cookies } from 'next/headers';

import { resolveBffForwardHeaders } from '@/shared/api/bff-headers';
import { requireActionAuth } from '@/shared/auth/action-guards';
import { env } from '@/shared/env';
import { ACCESS_TOKEN_COOKIE } from '@/shared/auth/cookie-names';
import { err, ok, type ActionResult } from '@/shared/http/result';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface UploadedImageResult {
  readonly url: string;
  readonly thumbUrl?: string;
  readonly filename: string;
}

export async function uploadImageAction(
  formData: FormData
): Promise<ActionResult<UploadedImageResult>> {
  const auth = await requireActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token) {
    return err('Authentication required to upload images.', { status: 401 });
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return err('Please select an image file to upload.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return err('Image must be 5 MB or smaller.');
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return err('Only JPG, PNG, and WebP images are allowed.');
  }

  try {
    const outbound = new FormData();
    outbound.append('file', file, file.name);
    const bffHeaders = await resolveBffForwardHeaders();

    const response = await fetch(`${env.nestjsApiUrl}/v1/uploads`, {
      method: 'POST',
      headers: {
        ...bffHeaders,
        Authorization: `Bearer ${token}`,
      },
      body: outbound,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      let message = 'Image upload failed.';
      try {
        const body = (await response.json()) as { message?: string | string[] };
        if (typeof body.message === 'string') message = body.message;
        else if (Array.isArray(body.message) && body.message[0]) {
          message = body.message[0];
        }
      } catch {
        // ignore parse error
      }
      return err(message, { status: response.status });
    }

    const data = (await response.json()) as UploadedImageResult;
    if (!data.url) {
      return err('Upload succeeded but no image URL was returned.');
    }

    return ok({
      url: data.url,
      thumbUrl: data.thumbUrl,
      filename: data.filename,
    });
  } catch {
    return err('Unable to upload image. Please try again.');
  }
}
