/**
 * Resolves backend-stored media paths (e.g. `/static/uploads/abc.webp`) to the
 * Next.js BFF media proxy (`/api/media/uploads/abc.webp`) so the internal
 * backend origin never leaks to the browser.
 */
export function resolveMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (trimmed.length === 0) return null;

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  if (trimmed.startsWith('/api/media/')) {
    return trimmed;
  }

  if (trimmed.startsWith('/static/')) {
    return `/api/media/${trimmed.slice('/static/'.length)}`;
  }

  if (trimmed.startsWith('static/')) {
    return `/api/media/${trimmed.slice('static/'.length)}`;
  }

  return `/api/media/${trimmed.replace(/^\/+/, '')}`;
}
