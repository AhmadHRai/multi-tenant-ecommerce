import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CartProvider } from '@/features/cart/cart-context';
import type { CartData } from '@/features/cart/types';
import type { AddressItem } from '@/features/checkout/types';
import { CheckoutView } from '@/features/checkout/views/checkout-view';

const placeOrderMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/checkout/actions', () => ({
  createAddressAction: vi.fn(),
  placeOrderAction: (...args: unknown[]) => placeOrderMock(...args),
}));

vi.mock('@/features/cart/actions', () => ({
  addToCartAction: vi.fn(),
  applyCouponAction: vi.fn(),
  refreshCartAction: vi.fn(async () => ({ ok: true, data: null })),
  removeCartItemAction: vi.fn(),
  updateCartItemAction: vi.fn(),
}));

const sampleCart: CartData = {
  id: 'cart-1',
  userId: 'user-1',
  guestId: null,
  items: [
    {
      id: 'item-1',
      cartId: 'cart-1',
      productVariantId: 'var-1',
      quantity: 2,
      priceAtAdd: 25,
      variant: {
        id: 'var-1',
        productId: 'prod-1',
        sku: 'SKU-1',
        price: 25,
        compareAtPrice: null,
        stock: 10,
        trackInventory: true,
        attributes: {},
        images: [],
        product: {
          id: 'prod-1',
          title: 'Test Headphones',
          status: 'published',
          vendorId: 'vendor-1',
          vendor: {
            id: 'vendor-1',
            name: 'Audio Store',
            slug: 'audio-store',
            status: 'active',
            flatShippingFee: 5,
          },
          images: [],
        },
      },
    },
  ],
};

const sampleAddress: AddressItem = {
  id: 'addr-1',
  userId: 'user-1',
  label: 'Home',
  fullName: 'Jane Doe',
  phone: '555-0100',
  line1: '123 Main St',
  city: 'Austin',
  state: 'TX',
  postalCode: '78701',
  country: 'US',
  isDefault: true,
};

describe('CheckoutView idempotency', () => {
  it('reuses the same Idempotency-Key across retries for the same checkout attempt', async () => {
    placeOrderMock.mockResolvedValue({ ok: false, error: 'Temporary error' });

    const user = userEvent.setup();
    render(
      <CartProvider initialCart={sampleCart}>
        <CheckoutView initialAddresses={[sampleAddress]} />
      </CartProvider>
    );

    const placeOrderBtn = screen.getByRole('button', { name: /Place Order/i });
    await user.click(placeOrderBtn);
    await waitFor(() => expect(placeOrderMock).toHaveBeenCalledTimes(1));

    await user.click(placeOrderBtn);
    await waitFor(() => expect(placeOrderMock).toHaveBeenCalledTimes(2));

    const firstCall = placeOrderMock.mock.calls[0]?.[0] as { idempotencyKey: string };
    const secondCall = placeOrderMock.mock.calls[1]?.[0] as { idempotencyKey: string };
    expect(firstCall.idempotencyKey).toBeTruthy();
    expect(firstCall.idempotencyKey).toBe(secondCall.idempotencyKey);
  });
});
