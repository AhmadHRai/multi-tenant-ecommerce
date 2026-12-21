'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';

import {
  addToCartAction,
  applyCouponAction,
  refreshCartAction,
  removeCartItemAction,
  updateCartItemAction,
} from '@/features/cart/actions';
import type { CartData, CartItemData } from '@/features/cart/types';
import {
  computeCartTotalsSummary,
  groupCartItemsByVendor,
  type AppliedCoupon,
  type CartTotalsSummary,
  type VendorCartGroup,
} from '@/features/cart/utils';
import { toDecimalNumber } from '@/shared/lib/format';

interface CartContextValue {
  readonly cart: CartData | null;
  readonly items: readonly CartItemData[];
  readonly vendorGroups: readonly VendorCartGroup[];
  readonly appliedCoupons: Readonly<Record<string, AppliedCoupon>>;
  readonly totals: CartTotalsSummary;
  readonly itemCount: number;
  readonly subtotal: number;
  readonly isOpen: boolean;
  readonly isMutating: boolean;
  readonly openDrawer: () => void;
  readonly closeDrawer: () => void;
  readonly setDrawerOpen: (open: boolean) => void;
  readonly addItem: (
    productVariantId: string,
    quantity?: number,
    options?: { readonly openDrawer?: boolean }
  ) => Promise<boolean>;
  readonly updateQuantity: (itemId: string, quantity: number) => Promise<boolean>;
  readonly removeItem: (itemId: string) => Promise<boolean>;
  readonly applyCoupon: (vendorId: string, code: string) => Promise<boolean>;
  readonly removeCoupon: (vendorId: string) => void;
  readonly clearCoupons: () => void;
  readonly refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export interface CartProviderProps {
  readonly initialCart: CartData | null;
  readonly children: ReactNode;
}

const COUPONS_STORAGE_KEY = 'mtecom_applied_coupons';
const EMPTY_COUPONS: Readonly<Record<string, AppliedCoupon>> = {};
const couponListeners = new Set<() => void>();
let cachedCouponsRaw: string | null = null;
let cachedCouponsValue: Readonly<Record<string, AppliedCoupon>> = EMPTY_COUPONS;

function subscribeCoupons(listener: () => void): () => void {
  couponListeners.add(listener);
  return () => {
    couponListeners.delete(listener);
  };
}

function getCouponsSnapshot(): Readonly<Record<string, AppliedCoupon>> {
  if (typeof window === 'undefined') return EMPTY_COUPONS;
  try {
    const raw = window.sessionStorage.getItem(COUPONS_STORAGE_KEY);
    if (raw === cachedCouponsRaw) return cachedCouponsValue;
    cachedCouponsRaw = raw;
    if (!raw) {
      cachedCouponsValue = EMPTY_COUPONS;
      return cachedCouponsValue;
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      cachedCouponsValue = parsed as Record<string, AppliedCoupon>;
      return cachedCouponsValue;
    }
    cachedCouponsValue = EMPTY_COUPONS;
    return cachedCouponsValue;
  } catch {
    return EMPTY_COUPONS;
  }
}

function getCouponsServerSnapshot(): Readonly<Record<string, AppliedCoupon>> {
  return EMPTY_COUPONS;
}

function writeCouponsStorage(next: Readonly<Record<string, AppliedCoupon>>): void {
  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(next);
      window.sessionStorage.setItem(COUPONS_STORAGE_KEY, serialized);
      cachedCouponsRaw = serialized;
      cachedCouponsValue = next;
    } catch {
      cachedCouponsValue = next;
    }
  } else {
    cachedCouponsValue = next;
  }
  for (const listener of couponListeners) {
    listener();
  }
}

export function CartProvider({ initialCart, children }: CartProviderProps) {
  const [prevInitialCart, setPrevInitialCart] = useState<CartData | null>(initialCart);
  const [cart, setCart] = useState<CartData | null>(initialCart);
  const appliedCoupons = useSyncExternalStore(
    subscribeCoupons,
    getCouponsSnapshot,
    getCouponsServerSnapshot
  );
  const [isOpen, setIsOpen] = useState(false);
  const [inFlightCount, setInFlightCount] = useState(0);
  const latestMutationSeq = useRef(0);

  // Sync cart when server layout revalidates with fresh initialCart
  if (initialCart !== prevInitialCart) {
    setPrevInitialCart(initialCart);
    setCart(initialCart);
  }

  const isMutating = inFlightCount > 0;
  const items = useMemo(() => cart?.items ?? [], [cart]);

  const vendorGroups = useMemo(
    () => groupCartItemsByVendor(items, appliedCoupons),
    [items, appliedCoupons]
  );

  const totals = useMemo(
    () => computeCartTotalsSummary(vendorGroups),
    [vendorGroups]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + toDecimalNumber(item.variant.price) * item.quantity,
        0
      ),
    [items]
  );

  const openDrawer = useCallback(() => setIsOpen(true), []);
  const closeDrawer = useCallback(() => setIsOpen(false), []);

  const refreshCart = useCallback(async () => {
    const seq = ++latestMutationSeq.current;
    const result = await refreshCartAction();
    if (result.ok && seq === latestMutationSeq.current) {
      setCart(result.data);
    }
  }, []);

  const addItem = useCallback(
    async (
      productVariantId: string,
      quantity = 1,
      options?: { readonly openDrawer?: boolean }
    ): Promise<boolean> => {
      const seq = ++latestMutationSeq.current;
      setInFlightCount((c) => c + 1);
      try {
        const result = await addToCartAction(productVariantId, quantity);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        if (seq === latestMutationSeq.current) {
          setCart(result.data);
        }
        toast.success('Added to cart');
        if (options?.openDrawer) {
          setIsOpen(true);
        }
        return true;
      } finally {
        setInFlightCount((c) => Math.max(0, c - 1));
      }
    },
    []
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number): Promise<boolean> => {
      const seq = ++latestMutationSeq.current;
      setInFlightCount((c) => c + 1);
      try {
        const result = await updateCartItemAction(itemId, quantity);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        if (seq === latestMutationSeq.current) {
          setCart(result.data);
        }
        return true;
      } finally {
        setInFlightCount((c) => Math.max(0, c - 1));
      }
    },
    []
  );

  const removeItem = useCallback(async (itemId: string): Promise<boolean> => {
    const seq = ++latestMutationSeq.current;
    setInFlightCount((c) => c + 1);
    try {
      const result = await removeCartItemAction(itemId);
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      if (seq === latestMutationSeq.current) {
        setCart(result.data);
      }
      toast.success('Removed from cart');
      return true;
    } finally {
      setInFlightCount((c) => Math.max(0, c - 1));
    }
  }, []);

  const applyCoupon = useCallback(
    async (vendorId: string, code: string): Promise<boolean> => {
      const group = vendorGroups.find((g) => g.vendor.id === vendorId);
      const groupSubtotal = group?.subtotal ?? 0;
      setInFlightCount((c) => c + 1);
      try {
        const result = await applyCouponAction(vendorId, code, groupSubtotal);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        writeCouponsStorage({
          ...getCouponsSnapshot(),
          [vendorId]: result.data,
        });
        toast.success(`Coupon ${result.data.code} applied`);
        return true;
      } finally {
        setInFlightCount((c) => Math.max(0, c - 1));
      }
    },
    [vendorGroups]
  );

  const removeCoupon = useCallback((vendorId: string) => {
    const next = { ...getCouponsSnapshot() };
    delete next[vendorId];
    writeCouponsStorage(next);
    toast.success('Coupon removed');
  }, []);

  const clearCoupons = useCallback(() => {
    writeCouponsStorage(EMPTY_COUPONS);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      items,
      vendorGroups,
      appliedCoupons,
      totals,
      itemCount,
      subtotal,
      isOpen,
      isMutating,
      openDrawer,
      closeDrawer,
      setDrawerOpen: setIsOpen,
      addItem,
      updateQuantity,
      removeItem,
      applyCoupon,
      removeCoupon,
      clearCoupons,
      refreshCart,
    }),
    [
      cart,
      items,
      vendorGroups,
      appliedCoupons,
      totals,
      itemCount,
      subtotal,
      isOpen,
      isMutating,
      openDrawer,
      closeDrawer,
      addItem,
      updateQuantity,
      removeItem,
      applyCoupon,
      removeCoupon,
      clearCoupons,
      refreshCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
