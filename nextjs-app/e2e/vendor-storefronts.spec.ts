import { expect, test } from '@playwright/test';

import { SEEDED } from './helpers';

test.describe('Vendor Subdomain & Path Storefronts & Theme Isolation', () => {
  test('visits 2 vendor storefronts with distinct themes, verifies data-theme, vendor nav/search, and shared cart', async ({
    page,
  }) => {
    // 1. Visit Vendor A (demo-store)
    await page.goto(`http://${SEEDED.vendorDemo.slug}.localhost:3001/`);
    const demoThemeRoot = page.locator('body [data-theme]').first();
    await expect(demoThemeRoot).toBeVisible({ timeout: 15_000 });
    const demoTheme = await demoThemeRoot.getAttribute('data-theme');
    expect(demoTheme).toBeTruthy();

    // Verify vendor-scoped navigation links
    await expect(
      page.getByRole('link', { name: /all products/i }).first()
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /main marketplace/i }).first()
    ).toBeVisible();

    // 2. Visit Vendor B (nordic-atelier)
    await page.goto(`http://${SEEDED.vendorNordic.slug}.localhost:3001/`);
    const nordicThemeRoot = page.locator('body [data-theme]').first();
    await expect(nordicThemeRoot).toBeVisible({ timeout: 15_000 });
    const nordicTheme = await nordicThemeRoot.getAttribute('data-theme');
    expect(nordicTheme).toBeTruthy();

    // Themes between the two seeded vendors should be distinct
    expect(nordicTheme).not.toEqual(demoTheme);

    // 3. Verify vendor-scoped search on Vendor B
    const searchInput = page.getByPlaceholder(/search/i).first();
    await expect(searchInput).toBeVisible({ timeout: 10_000 });
    await searchInput.fill('lamp');
    await searchInput.press('Enter');
    await page.waitForURL((url) => url.pathname.includes('/products'), {
      timeout: 10_000,
    });

    // 4. Add item on path-based Vendor A route and verify shared cart on /cart
    await page.goto(`/${SEEDED.vendorDemo.slug}/products`);
    const addA = page
      .getByRole('button', { name: /quick add|add to cart/i })
      .first();
    await expect(addA).toBeVisible({ timeout: 15_000 });
    await addA.click();
    await expect(page.getByText(/added to cart/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await page.goto('/cart');
    await expect(page.getByText(/demo store/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });
});
