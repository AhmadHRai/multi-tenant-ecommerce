import { expect, type Page } from '@playwright/test';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3001';
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000';

export const SEEDED = {
  admin: { email: 'admin@platform.local', password: 'Admin1234!' },
  buyer: { email: 'buyer@example.local', password: 'Buyer1234!' },
  vendorDemo: {
    email: 'vendor@example.local',
    password: 'Vendor1234!',
    slug: 'demo-store',
  },
  vendorNordic: {
    email: 'atelier@example.local',
    password: 'Vendor1234!',
    slug: 'nordic-atelier',
  },
} as const;

export async function loginViaUi(
  page: Page,
  email: string,
  password: string,
  expectedPathPrefix?: string
): Promise<void> {
  await page.goto('/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  if (expectedPathPrefix) {
    await page.waitForURL((url) => url.pathname.startsWith(expectedPathPrefix), {
      timeout: 15_000,
    });
  } else {
    await page.waitForURL((url) => url.pathname !== '/login', {
      timeout: 15_000,
    });
  }
}

export async function apiLogin(
  email: string,
  password: string
): Promise<string> {
  const res = await fetch(`${API_URL}/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(res.ok, `API login failed for ${email}`).toBeTruthy();
  const data = (await res.json()) as { access_token?: string; accessToken?: string };
  const token = data.access_token ?? data.accessToken;
  if (!token) {
    throw new Error('Missing access token in login response');
  }
  return token;
}
