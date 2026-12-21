import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mockEnv = vi.hoisted(() => ({
  nestjsApiUrl: 'https://api.internal.example',
}));

vi.mock('@/shared/env', () => ({
  env: mockEnv,
}));

import { GET } from '@/app/api/media/[...path]/route';

function makeContext(path: string[]): { params: Promise<{ path: string[] }> } {
  return { params: Promise.resolve({ path }) };
}

function makeRequest(path = '/api/media/test.png'): Request {
  return new Request(`http://localhost:3001${path}`);
}

describe('GET /api/media/[...path]', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockEnv.nestjsApiUrl = 'https://api.internal.example';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('path validation and traversal rejection', () => {
    it('rejects an empty path with 400 without calling upstream', async () => {
      const fetchMock = vi.fn();
      global.fetch = fetchMock;

      const res = await GET(makeRequest(), makeContext([]));

      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toEqual({
        message: 'Media path is required',
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
      ['dot-dot traversal', ['..', 'etc', 'passwd']],
      ['nested dot-dot traversal', ['uploads', '..', '..', 'secret.txt']],
      ['current-dir dot segment', ['.', 'image.png']],
      ['URL-encoded dot-dot (%2e%2e)', ['%2e%2e', 'secret.png']],
      ['URL-encoded slash (%2f)', ['uploads%2f..%2fsecret.png']],
      ['backslash traversal', ['..\\secret.png']],
      ['forward slash inside segment', ['uploads/secret.png']],
      ['empty segment', ['uploads', '', 'image.png']],
      ['null byte injection', ['image.png\0.jpg']],
      ['query string injection', ['image.png?admin=1']],
      ['whitespace in segment', ['my image.png']],
    ])('rejects %s with 400 without calling upstream', async (_label, segments) => {
      const fetchMock = vi.fn();
      global.fetch = fetchMock;

      const res = await GET(makeRequest(), makeContext(segments));

      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toEqual({
        message: 'Invalid media path',
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('origin and SSRF containment', () => {
    it('proxies only to configured NESTJS_API_URL /static path with redirect: error and timeout signal', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { 'content-type': 'image/webp' },
        })
      );
      global.fetch = fetchMock;

      const res = await GET(
        makeRequest('/api/media/vendors/shop-1/logo_v2.webp'),
        makeContext(['vendors', 'shop-1', 'logo_v2.webp'])
      );

      expect(res.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [calledUrl, init] = fetchMock.mock.calls[0] as [
        string,
        RequestInit,
      ];
      expect(calledUrl).toBe(
        'https://api.internal.example/static/vendors/shop-1/logo_v2.webp'
      );
      expect(init.cache).toBe('no-store');
      expect(init.redirect).toBe('error');
      expect(init.signal).toBeInstanceOf(AbortSignal);
    });
  });

  describe('safe response header forwarding and MIME hardening', () => {
    it.each([
      ['image/jpeg', 'image/jpeg'],
      ['image/png; charset=binary', 'image/png'],
      ['IMAGE/WEBP', 'image/webp'],
      ['image/gif', 'image/gif'],
      ['image/avif', 'image/avif'],
    ])(
      'serves safe inline image type %s as %s with security headers and strips sensitive upstream headers',
      async (upstreamType, expectedType) => {
        const bodyBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
        const fetchMock = vi.fn().mockResolvedValue(
          new Response(bodyBytes, {
            status: 200,
            headers: {
              'content-type': upstreamType,
              'content-length': '4',
              etag: '"abc123"',
              'set-cookie': 'session=secret; HttpOnly',
              'x-powered-by': 'Express',
              connection: 'keep-alive',
              'x-internal-secret': 'leak',
            },
          })
        );
        global.fetch = fetchMock;

        const res = await GET(makeRequest(), makeContext(['photo.png']));

        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe(expectedType);
        expect(res.headers.get('x-content-type-options')).toBe('nosniff');
        expect(res.headers.get('content-security-policy')).toBe(
          "default-src 'none'; sandbox"
        );
        expect(res.headers.get('content-disposition')).toBeNull();
        expect(res.headers.get('content-length')).toBe('4');
        expect(res.headers.get('etag')).toBe('"abc123"');
        expect(res.headers.get('cache-control')).toBe(
          'public, max-age=3600, stale-while-revalidate=86400'
        );

        // Sensitive / hop-by-hop upstream headers must not leak
        expect(res.headers.get('set-cookie')).toBeNull();
        expect(res.headers.get('x-powered-by')).toBeNull();
        expect(res.headers.get('connection')).toBeNull();
        expect(res.headers.get('x-internal-secret')).toBeNull();
      }
    );

    it.each([
      'image/svg+xml',
      'text/html; charset=utf-8',
      'application/javascript',
      'application/pdf',
    ])(
      'downgrades non-allowlisted content-type %s to application/octet-stream with attachment disposition',
      async (unsafeType) => {
        const fetchMock = vi.fn().mockResolvedValue(
          new Response('<svg onload="alert(1)"/>', {
            status: 200,
            headers: { 'content-type': unsafeType },
          })
        );
        global.fetch = fetchMock;

        const res = await GET(makeRequest(), makeContext(['file.svg']));

        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe('application/octet-stream');
        expect(res.headers.get('content-disposition')).toBe('attachment');
        expect(res.headers.get('x-content-type-options')).toBe('nosniff');
        expect(res.headers.get('content-security-policy')).toBe(
          "default-src 'none'; sandbox"
        );
      }
    );

    it('defaults missing upstream content-type to application/octet-stream with attachment disposition', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(new Uint8Array([1, 2]), {
          status: 200,
        })
      );
      global.fetch = fetchMock;

      const res = await GET(makeRequest(), makeContext(['blob.bin']));

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/octet-stream');
      expect(res.headers.get('content-disposition')).toBe('attachment');
    });
  });

  describe('upstream error mapping', () => {
    it('maps upstream 404 to 404', async () => {
      global.fetch = vi
        .fn()
        .mockResolvedValue(new Response('Not Found', { status: 404 }));

      const res = await GET(makeRequest(), makeContext(['missing.png']));

      expect(res.status).toBe(404);
      await expect(res.json()).resolves.toEqual({
        message: 'Media not found',
      });
    });

    it.each([500, 503, 403])(
      'maps upstream %i to 502',
      async (upstreamStatus) => {
        global.fetch = vi
          .fn()
          .mockResolvedValue(new Response('Error', { status: upstreamStatus }));

        const res = await GET(makeRequest(), makeContext(['broken.png']));

        expect(res.status).toBe(502);
        await expect(res.json()).resolves.toEqual({
          message: 'Media not found',
        });
      }
    );

    it('maps upstream 200 with null body to 502', async () => {
      global.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));

      const res = await GET(makeRequest(), makeContext(['empty.png']));

      expect(res.status).toBe(502);
      await expect(res.json()).resolves.toEqual({
        message: 'Media not found',
      });
    });

    it('maps network/redirect/timeout fetch rejections to 502', async () => {
      global.fetch = vi
        .fn()
        .mockRejectedValue(new TypeError('Failed to fetch / redirect blocked'));

      const res = await GET(makeRequest(), makeContext(['timeout.png']));

      expect(res.status).toBe(502);
      await expect(res.json()).resolves.toEqual({
        message: 'Failed to load media',
      });
    });
  });
});
