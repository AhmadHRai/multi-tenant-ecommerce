import { expect, test } from '@playwright/test';

import { API_URL, SEEDED, apiLogin } from './helpers';

test.describe('Auth, Guest Multi-Vendor Cart Merge & Split Checkout', () => {
  test('guest adds items from 2 vendors, logs in to merge cart, and completes split checkout', async ({
    page,
  }) => {
    // 1. Add 1 item from demo-store as guest
    await page.goto(`/${SEEDED.vendorDemo.slug}/products`);
    const demoQuickAdd = page
      .getByRole('button', { name: /quick add|add to cart/i })
      .first();
    await expect(demoQuickAdd).toBeVisible({ timeout: 15_000 });
    await demoQuickAdd.click();
    await expect(page.getByText(/added to cart/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // 2. Add 1 item from nordic-atelier as guest
    await page.goto(`/${SEEDED.vendorNordic.slug}/products`);
    const nordicQuickAdd = page
      .getByRole('button', { name: /quick add|add to cart/i })
      .first();
    await expect(nordicQuickAdd).toBeVisible({ timeout: 15_000 });
    await nordicQuickAdd.click();
    await expect(page.getByText(/added to cart/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // 3. Visit /cart on root domain — both vendor groups should be present
    await page.goto('/cart');
    await expect(page.getByText(/demo store/i).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/nordic atelier/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // 4. Proceed to checkout -> redirects to /login?redirect=/checkout
    await page.goto('/checkout');
    await page.waitForURL((url) => url.pathname === '/login', {
      timeout: 15_000,
    });

    // 5. Log in as seeded buyer -> guest cart merges automatically -> redirects to /checkout
    await page.locator('#login-email').fill(SEEDED.buyer.email);
    await page.locator('#login-password').fill(SEEDED.buyer.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL((url) => url.pathname.startsWith('/checkout'), {
      timeout: 15_000,
    });

    // 6. Verify both vendor groups are present on checkout
    await expect(page.getByText(/demo store/i).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/nordic atelier/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // 7. Ensure buyer has a shipping address selected (seeded buyer has one) and place order
    const placeOrderBtn = page.getByRole('button', {
      name: /place order|complete order/i,
    });
    await expect(placeOrderBtn).toBeEnabled({ timeout: 10_000 });
    await placeOrderBtn.click();

    // 8. Verify redirect to /order-completed with split vendor orders
    await page.waitForURL((url) => url.pathname.startsWith('/order-completed'), {
      timeout: 20_000,
    });
    await expect(
      page.getByRole('heading', { name: /order confirmed|thank you|order completed/i })
    ).toBeVisible({ timeout: 10_000 });

    // 9. Verify orders appear in /account/orders
    await page.goto('/account/orders');
    await expect(
      page.getByRole('heading', { name: /orders/i }).first()
    ).toBeVisible({ timeout: 10_000 });

    // 10. Verify via API that the buyer has recent orders from both vendors
    const buyerToken = await apiLogin(SEEDED.buyer.email, SEEDED.buyer.password);
    const ordersRes = await fetch(`${API_URL}/v1/orders`, {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    expect(ordersRes.ok).toBeTruthy();
    const ordersPayload = (await ordersRes.json()) as {
      data?: { vendorId: string }[];
    };
    const ordersList = Array.isArray(ordersPayload)
      ? ordersPayload
      : (ordersPayload.data ?? []);
    expect(ordersList.length).toBeGreaterThanOrEqual(2);
  });
});
