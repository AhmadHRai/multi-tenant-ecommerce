import { expect, test } from '@playwright/test';

import { SEEDED, loginViaUi } from './helpers';

test.describe('Merchant ERP Dashboard Workflow', () => {
  test('vendor accesses ERP overview, purchase orders, inventory, catalog, orders, analytics, and audit log', async ({
    page,
  }) => {
    await loginViaUi(
      page,
      SEEDED.vendorDemo.email,
      SEEDED.vendorDemo.password
    );

    // 1. Executive Overview (/dashboard)
    await page.goto('/dashboard');
    await expect(
      page.getByRole('heading', { name: /overview|dashboard/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // 2. Purchase Orders (/dashboard/inventory/purchase-orders)
    await page.goto('/dashboard/inventory/purchase-orders');
    await expect(
      page.getByRole('heading', { name: /purchase orders/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // 3. Inventory Stock Levels (/dashboard/inventory)
    await page.goto('/dashboard/inventory');
    await expect(
      page.getByRole('heading', { name: /inventory|stock levels/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // 4. Products Catalog (/dashboard/products)
    await page.goto('/dashboard/products');
    await expect(
      page.getByRole('heading', { name: /catalog & products|products/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // 5. Orders & Fulfillment (/dashboard/orders)
    await page.goto('/dashboard/orders');
    await expect(
      page.getByRole('heading', { name: /orders/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // 6. Analytics (/dashboard/analytics)
    await page.goto('/dashboard/analytics');
    await expect(
      page.getByRole('heading', { name: /analytics/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // 7. Audit Log (/dashboard/audit-log)
    await page.goto('/dashboard/audit-log');
    await expect(
      page.getByRole('heading', { name: /audit log/i }).first()
    ).toBeVisible({ timeout: 15_000 });
  });
});
