'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

export type TableDensity = 'comfortable' | 'compact';

interface StoredPreferences {
  readonly density: TableDensity;
  readonly sidebarCollapsed: boolean;
}

interface ErpPreferencesState extends StoredPreferences {
  readonly setDensity: (density: TableDensity) => void;
  readonly setSidebarCollapsed: (collapsed: boolean) => void;
  readonly toggleSidebar: () => void;
}

const STORAGE_KEY = 'mtecom.erp.preferences.v1';
const DEFAULT_PREFS: StoredPreferences = {
  density: 'comfortable',
  sidebarCollapsed: false,
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: StoredPreferences = DEFAULT_PREFS;

function readSnapshot(): StoredPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = DEFAULT_PREFS;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as {
      density?: unknown;
      sidebarCollapsed?: unknown;
    };
    cachedSnapshot = {
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      sidebarCollapsed:
        typeof parsed.sidebarCollapsed === 'boolean'
          ? parsed.sidebarCollapsed
          : false,
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_PREFS;
  }
}

function getServerSnapshot(): StoredPreferences {
  return DEFAULT_PREFS;
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function writeSnapshot(next: StoredPreferences): void {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = next;
  } catch {
    // Ignore storage write errors
  }
  for (const listener of listeners) {
    listener();
  }
}

const ErpPreferencesContext = createContext<ErpPreferencesState | null>(null);

export function ErpPreferencesProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const prefs = useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);

  const setDensity = useCallback((density: TableDensity) => {
    const current = readSnapshot();
    writeSnapshot({ ...current, density });
  }, []);

  const setSidebarCollapsed = useCallback((sidebarCollapsed: boolean) => {
    const current = readSnapshot();
    writeSnapshot({ ...current, sidebarCollapsed });
  }, []);

  const toggleSidebar = useCallback(() => {
    const current = readSnapshot();
    writeSnapshot({
      ...current,
      sidebarCollapsed: !current.sidebarCollapsed,
    });
  }, []);

  const value = useMemo<ErpPreferencesState>(
    () => ({
      density: prefs.density,
      sidebarCollapsed: prefs.sidebarCollapsed,
      setDensity,
      setSidebarCollapsed,
      toggleSidebar,
    }),
    [prefs.density, prefs.sidebarCollapsed, setDensity, setSidebarCollapsed, toggleSidebar]
  );

  return (
    <ErpPreferencesContext.Provider value={value}>
      {children}
    </ErpPreferencesContext.Provider>
  );
}

export function useErpPreferences(): ErpPreferencesState {
  const ctx = useContext(ErpPreferencesContext);
  if (!ctx) {
    return {
      ...DEFAULT_PREFS,
      setDensity: () => undefined,
      setSidebarCollapsed: () => undefined,
      toggleSidebar: () => undefined,
    };
  }
  return ctx;
}
