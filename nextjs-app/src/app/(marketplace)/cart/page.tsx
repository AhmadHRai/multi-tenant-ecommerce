import type { Metadata } from 'next';
import { CartPageView } from '@/features/cart/views/cart-page-view';

export const metadata: Metadata = {
  title: 'Shopping Cart',
  description: 'Review your multi-vendor shopping cart, apply vendor coupons, and proceed to checkout.',
};

export default function CartPage() {
  return <CartPageView />;
}
