import { expect, test } from '@playwright/test';

import { SEEDED, loginViaUi } from './helpers';

test.describe('Platform Admin Console', () => {
  test('admin views overview, vendors, users, creates and deletes a category, and checks reviews & audit log', async ({
    page,
  }) => {
    await loginViaUi(page, SEEDED.admin.email, SEEDED.admin.password);

    // 1. Platform Overview (/admin)
    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { name: /platform overview/i })
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/platform gmv/i)).toBeVisible();

    // 2. Vendors Management (/admin/vendors)
    await page.goto('/admin/vendors');
    await expect(
      page.getByRole('heading', { name: /^vendors$/i })
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/demo store/i).first()).toBeVisible();

    // 3. Users Management (/admin/users)
    await page.goto('/admin/users');
    await expect(
      page.getByRole('heading', { name: /^users$/i })
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(SEEDED.buyer.email)).toBeVisible();

    // 4. Categories & Attributes (/admin/categories) — create a new nested category
    await page.goto('/admin/categories');
    await expect(
      page.getByRole('heading', { name: /categories & attributes/i })
    ).toBeVisible({ timeout: 15_000 });

    const uniqueSuffix = Date.now().toString().slice(-5);
    const catName = `E2E Category ${uniqueSuffix}`;
    await page.getByRole('button', { name: /new root category/i }).click();
    await page.getByLabel(/category name/i).fill(catName);
    await page.getByRole('button', { name: /create category/i }).click();

    await expect(page.getByText(catName).first()).toBeVisible({ timeout: 10_000 });

    // Clean up created E2E category
    await page.getByRole('button', { name: `Delete ${catName}` }).click();
    await page.getByRole('button', { name: /^delete$/i }).click();
    await expect(page.getByText(catName)).toHaveCount(0, { timeout: 10_000 });

    // 5. Reviews Moderation (/admin/reviews)
    await page.goto('/admin/reviews');
    await expect(
      page.getByRole('heading', { name: /reviews moderation/i })
    ).toBeVisible({ timeout: 15_000 });

    // 6. Platform Audit Log (/admin/audit-log)
    await page.goto('/admin/audit-log');
    await expect(
      page.getByRole('heading', { name: /platform audit log/i })
    ).toBeVisible({ timeout: 15_000 });
  });

  test('non-staff buyer is redirected away from /admin', async ({ page }) => {
    await loginViaUi(page, SEEDED.buyer.email, SEEDED.buyer.password);
    await page.goto('/admin');
    await page.waitForURL((url) => !url.pathname.startsWith('/admin'), {
      timeout: 15_000,
    });
  });
});
