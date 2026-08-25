'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { apiGet, errorMessage } from '@/lib/client/api';
import type { Professional, Service, Store } from '@/lib/types';
import { getVertical, type VerticalConfig } from '@/lib/verticals';

/**
 * Store context for the panel.
 *
 * The store, its services and its professionals are loaded once per session
 * and shared, because nearly every screen needs all three and the manual
 * booking form needs them together. `reload` is exposed so a screen that
 * changes one of them keeps the rest of the panel honest.
 */

interface StoreContextValue {
  store: Store | null;
  services: Service[];
  professionals: Professional[];
  vertical: VerticalConfig;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setStore: (store: Store) => void;
  setServices: (services: Service[]) => void;
  setProfessionals: (professionals: Professional[]) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  storeId,
  children,
}: {
  storeId: string;
  children: React.ReactNode;
}) {
  const [store, setStore] = useState<Store | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [storeData, servicesData, professionalsData] = await Promise.all([
        apiGet<{ store: Store }>(`/api/admin/stores/${storeId}`),
        apiGet<{ services: Service[] }>(`/api/admin/stores/${storeId}/services`),
        apiGet<{ professionals: Professional[] }>(`/api/admin/stores/${storeId}/professionals`),
      ]);
      setStore(storeData.store);
      setServices(servicesData.services);
      setProfessionals(professionalsData.professionals);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<StoreContextValue>(
    () => ({
      store,
      services,
      professionals,
      vertical: getVertical(store?.vertical),
      loading,
      error,
      reload,
      setStore,
      setServices,
      setProfessionals,
    }),
    [store, services, professionals, loading, error, reload],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore precisa estar dentro de <StoreProvider>.');
  return context;
}

/** Narrowed accessor for screens that only render once the store is loaded. */
export function useLoadedStore(): StoreContextValue & { store: Store } {
  const context = useStore();
  if (!context.store) throw new Error('A loja ainda não foi carregada.');
  return context as StoreContextValue & { store: Store };
}
