'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';

const COMPARE_STORAGE_KEY = 'mtecom.compare.v1';
export const MAX_COMPARE_ITEMS = 4;

const EMPTY_IDS: readonly string[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: readonly string[] = EMPTY_IDS;

function subscribeCompareStore(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== 'undefined') {
    const onStorage = (event: StorageEvent) => {
      if (event.key === COMPARE_STORAGE_KEY) {
        listener();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

function getCompareSnapshot(): readonly string[] {
  if (typeof window === 'undefined') return EMPTY_IDS;
  try {
    const raw = window.sessionStorage.getItem(COMPARE_STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_IDS;
      return cachedParsed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedParsed = parsed
        .filter((item): item is string => typeof item === 'string' && item.length > 0)
        .slice(0, MAX_COMPARE_ITEMS);
      return cachedParsed;
    }
  } catch {
    // Ignore storage access errors
  }
  cachedParsed = EMPTY_IDS;
  return cachedParsed;
}

function getServerSnapshot(): readonly string[] {
  return EMPTY_IDS;
}

function writeCompareStore(next: readonly string[]): void {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedParsed = next;
  try {
    window.sessionStorage.setItem(COMPARE_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage access errors
  }
  listeners.forEach((listener) => listener());
}

interface CompareContextValue {
  readonly compareIds: readonly string[];
  readonly count: number;
  readonly isComparing: (productId: string) => boolean;
  readonly toggleCompare: (productId: string, productTitle?: string) => void;
  readonly removeCompare: (productId: string) => void;
  readonly clearCompare: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { readonly children: ReactNode }) {
  const compareIds = useSyncExternalStore(
    subscribeCompareStore,
    getCompareSnapshot,
    getServerSnapshot
  );

  const isComparing = useCallback(
    (productId: string) => compareIds.includes(productId),
    [compareIds]
  );

  const toggleCompare = useCallback(
    (productId: string, productTitle?: string) => {
      const current = getCompareSnapshot();
      if (current.includes(productId)) {
        writeCompareStore(current.filter((id) => id !== productId));
        toast.success(
          productTitle ? `Removed ${productTitle} from compare` : 'Removed from compare'
        );
        return;
      }
      if (current.length >= MAX_COMPARE_ITEMS) {
        toast.error(`You can compare up to ${MAX_COMPARE_ITEMS} products at a time.`);
        return;
      }
      writeCompareStore([...current, productId]);
      toast.success(
        productTitle ? `Added ${productTitle} to compare` : 'Added to compare'
      );
    },
    []
  );

  const removeCompare = useCallback((productId: string) => {
    const current = getCompareSnapshot();
    writeCompareStore(current.filter((id) => id !== productId));
  }, []);

  const clearCompare = useCallback(() => {
    writeCompareStore(EMPTY_IDS);
  }, []);

  const value = useMemo<CompareContextValue>(
    () => ({
      compareIds,
      count: compareIds.length,
      isComparing,
      toggleCompare,
      removeCompare,
      clearCompare,
    }),
    [compareIds, isComparing, toggleCompare, removeCompare, clearCompare]
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare must be used within a CompareProvider');
  }
  return ctx;
}
