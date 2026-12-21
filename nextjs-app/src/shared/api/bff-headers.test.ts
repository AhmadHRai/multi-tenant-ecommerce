import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { mockHeadersFn, mockEnv } = vi.hoisted(() => ({
  mockHeadersFn: vi.fn<() => Promise<Headers>>(),
  mockEnv: {
    internalBffSecret: 'test-bff-secret' as string | undefined,
  },
}));

vi.mock('next/headers', () => ({
  headers: () => mockHeadersFn(),
}));

vi.mock('@/shared/env', () => ({
  env: mockEnv,
}));

import { resolveBffForwardHeaders } from '@/shared/api/bff-headers';

describe('resolveBffForwardHeaders', () => {
  const originalTrustedHops = process.env.TRUSTED_PROXY_HOPS;

  beforeEach(() => {
    delete process.env.TRUSTED_PROXY_HOPS;
    mockHeadersFn.mockReset();
    mockEnv.internalBffSecret = 'test-bff-secret';
  });

  afterEach(() => {
    if (originalTrustedHops === undefined) {
      delete process.env.TRUSTED_PROXY_HOPS;
    } else {
      process.env.TRUSTED_PROXY_HOPS = originalTrustedHops;
    }
    vi.restoreAllMocks();
  });

  it('attaches x-bff-secret and omits client IP headers when TRUSTED_PROXY_HOPS is unset or <= 0', async () => {
    const incoming = new Headers({
      'x-forwarded-for': '203.0.113.10, 198.51.100.5',
      'x-real-ip': '203.0.113.10',
    });

    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
    });

    process.env.TRUSTED_PROXY_HOPS = '0';
    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
    });

    process.env.TRUSTED_PROXY_HOPS = '-2';
    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
    });

    process.env.TRUSTED_PROXY_HOPS = 'not-a-number';
    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
    });

    expect(mockHeadersFn).not.toHaveBeenCalled();
  });

  it('omits x-bff-secret when internalBffSecret is undefined', async () => {
    mockEnv.internalBffSecret = undefined;

    await expect(resolveBffForwardHeaders(new Headers())).resolves.toEqual({});
  });

  it('selects hop-stripped client IP from the right side of x-forwarded-for when TRUSTED_PROXY_HOPS > 0', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    const incoming = new Headers({
      'x-forwarded-for': '192.0.2.1, 203.0.113.42, 198.51.100.7',
    });

    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
      'x-forwarded-for': '198.51.100.7',
      'x-real-ip': '198.51.100.7',
    });

    process.env.TRUSTED_PROXY_HOPS = '2';
    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
      'x-forwarded-for': '203.0.113.42',
      'x-real-ip': '203.0.113.42',
    });
  });

  it('clamps to the leftmost hop when TRUSTED_PROXY_HOPS exceeds x-forwarded-for hop count', async () => {
    process.env.TRUSTED_PROXY_HOPS = '5';
    const incoming = new Headers({
      'x-forwarded-for': ' 203.0.113.9 , , 198.51.100.1 ',
    });

    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
      'x-forwarded-for': '203.0.113.9',
      'x-real-ip': '203.0.113.9',
    });
  });

  it('falls back to x-real-ip when x-forwarded-for is absent', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    const incoming = new Headers({
      'x-real-ip': '203.0.113.77',
    });

    await expect(resolveBffForwardHeaders(incoming)).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
      'x-forwarded-for': '203.0.113.77',
      'x-real-ip': '203.0.113.77',
    });
  });

  it('reads headers from next/headers when incomingHeaders is not supplied', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    mockHeadersFn.mockResolvedValue(
      new Headers({
        'x-forwarded-for': '198.51.100.2, 203.0.113.88',
      })
    );

    await expect(resolveBffForwardHeaders()).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
      'x-forwarded-for': '203.0.113.88',
      'x-real-ip': '203.0.113.88',
    });
    expect(mockHeadersFn).toHaveBeenCalledTimes(1);
  });

  it('handles next/headers throwing outside request context gracefully', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    mockHeadersFn.mockRejectedValue(new Error('Outside request scope'));

    await expect(resolveBffForwardHeaders()).resolves.toEqual({
      'x-bff-secret': 'test-bff-secret',
    });
  });
});
