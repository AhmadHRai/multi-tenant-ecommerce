'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import {
  addToWishlistAction,
  removeFromWishlistAction,
} from '@/features/catalog/actions';
import type { WishlistEntry } from '@/features/catalog/types';

interface WishlistContextValue {
  readonly items: readonly WishlistEntry[];
  readonly count: number;
  readonly isMutating: boolean;
  readonly isWishlisted: (variantId: string) => boolean;
  readonly isProductWishlisted: (productId: string) => boolean;
  readonly toggleWishlist: (variantId: string) => Promise<void>;
  readonly removeWishlistItem: (variantId: string) => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export interface WishlistProviderProps {
  readonly initialItems: readonly WishlistEntry[];
  readonly isAuthenticated: boolean;
  readonly children: ReactNode;
}

export function WishlistProvider({
  initialItems,
  isAuthenticated,
  children,
}: WishlistProviderProps) {
  const router = useRouter();
  const [prevInitialItems, setPrevInitialItems] =
    useState<readonly WishlistEntry[]>(initialItems);
  const [items, setItems] = useState<readonly WishlistEntry[]>(initialItems);
  const [inFlightCount, setInFlightCount] = useState(0);
  const pendingVariantsRef = useRef(new Set<string>());
  const latestMutationSeq = useRef(0);

  // Sync wishlist when server layout revalidates with fresh initialItems
  if (initialItems !== prevInitialItems) {
    setPrevInitialItems(initialItems);
    setItems(initialItems);
  }

  const isMutating = inFlightCount > 0;

  const variantIdSet = useMemo(
    () => new Set(items.map((item) => item.productVariantId)),
    [items]
  );

  const productIdSet = useMemo(
    () => new Set(items.map((item) => item.variant.product.id)),
    [items]
  );

  const isWishlisted = useCallback(
    (variantId: string) => variantIdSet.has(variantId),
    [variantIdSet]
  );

  const isProductWishlisted = useCallback(
    (productId: string) => productIdSet.has(productId),
    [productIdSet]
  );

  const removeWishlistItem = useCallback(async (variantId: string) => {
    if (pendingVariantsRef.current.has(variantId)) return;
    pendingVariantsRef.current.add(variantId);
    const seq = ++latestMutationSeq.current;
    setInFlightCount((c) => c + 1);
    try {
      const result = await removeFromWishlistAction(variantId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (seq === latestMutationSeq.current) {
        setItems(result.data);
      }
      toast.success('Removed from wishlist');
    } finally {
      pendingVariantsRef.current.delete(variantId);
      setInFlightCount((c) => Math.max(0, c - 1));
    }
  }, []);

  const toggleWishlist = useCallback(
    async (variantId: string) => {
      if (!isAuthenticated) {
        toast.info('Sign in to save items to your wishlist.', {
          action: {
            label: 'Sign in',
            onClick: () => router.push('/login'),
          },
        });
        return;
      }

      if (pendingVariantsRef.current.has(variantId)) return;
      pendingVariantsRef.current.add(variantId);
      const seq = ++latestMutationSeq.current;
      setInFlightCount((c) => c + 1);
      try {
        const exists = variantIdSet.has(variantId);
        const result = exists
          ? await removeFromWishlistAction(variantId)
          : await addToWishlistAction(variantId);

        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        if (seq === latestMutationSeq.current) {
          setItems(result.data);
        }
        toast.success(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      } finally {
        pendingVariantsRef.current.delete(variantId);
        setInFlightCount((c) => Math.max(0, c - 1));
      }
    },
    [isAuthenticated, router, variantIdSet]
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      items,
      count: items.length,
      isMutating,
      isWishlisted,
      isProductWishlisted,
      toggleWishlist,
      removeWishlistItem,
    }),
    [
      items,
      isMutating,
      isWishlisted,
      isProductWishlisted,
      toggleWishlist,
      removeWishlistItem,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}
