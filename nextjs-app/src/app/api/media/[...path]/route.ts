import 'server-only';

import { NextResponse } from 'next/server';
import { env } from '@/shared/env';

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;
const UPSTREAM_TIMEOUT_MS = 15_000;

const SAFE_INLINE_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;

  if (!Array.isArray(path) || path.length === 0) {
    return NextResponse.json(
      { message: 'Media path is required' },
      { status: 400 }
    );
  }

  for (const segment of path) {
    if (
      !segment ||
      segment === '.' ||
      segment === '..' ||
      !SAFE_SEGMENT.test(segment)
    ) {
      return NextResponse.json(
        { message: 'Invalid media path' },
        { status: 400 }
      );
    }
  }

  const encodedPath = path
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const upstreamUrl = `${env.nestjsApiUrl}/static/${encodedPath}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { message: 'Media not found' },
        { status: upstream.status === 404 ? 404 : 502 }
      );
    }

    const rawContentType = (
      upstream.headers.get('content-type') ?? 'application/octet-stream'
    )
      .split(';')[0]
      ?.trim()
      .toLowerCase();

    const isSafeInlineImage =
      Boolean(rawContentType) &&
      SAFE_INLINE_IMAGE_TYPES.has(rawContentType as string);

    const headers = new Headers();
    headers.set(
      'content-type',
      isSafeInlineImage ? (rawContentType as string) : 'application/octet-stream'
    );
    headers.set('x-content-type-options', 'nosniff');
    headers.set('content-security-policy', "default-src 'none'; sandbox");
    if (!isSafeInlineImage) {
      headers.set('content-disposition', 'attachment');
    }

    const contentLength = upstream.headers.get('content-length');
    const etag = upstream.headers.get('etag');
    if (contentLength) headers.set('content-length', contentLength);
    if (etag) headers.set('etag', etag);
    headers.set(
      'cache-control',
      'public, max-age=3600, stale-while-revalidate=86400'
    );

    return new NextResponse(upstream.body, {
      status: 200,
      headers,
    });
  } catch {
    return NextResponse.json(
      { message: 'Failed to load media' },
      { status: 502 }
    );
  }
}
