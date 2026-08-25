'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/components/auth-provider';
import { ErrorState, LinkButton, Spinner } from '@/components/ui';
import { errorMessage } from '@/lib/client/api';
import { fetchStores } from '@/lib/client/data';
import type { Store } from '@/lib/types';

/**
 * The panel's front door: send the owner to their store, or to onboarding when
 * they do not have one yet. Multi-store owners get a picker instead of a guess.
 */
export default function AdminIndexPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [stores, setStores] = useState<Store[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setError(null);

    try {
      const data = { stores: await fetchStores(user.uid) };
      if (data.stores.length === 0) {
        router.replace('/admin/onboarding');
        return;
      }
      if (data.stores.length === 1) {
        router.replace(`/admin/${data.stores[0].id}`);
        return;
      }
      setStores(data.stores);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, [router, user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <ErrorState message={error} onRetry={() => void load()} />
      </main>
    );
  }

  if (!stores) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-2xl font-bold text-slate-900">Seus estabelecimentos</h1>
      <p className="mt-1 text-sm text-slate-500">Escolha qual agenda você quer abrir.</p>

      <ul className="mt-6 space-y-3">
        {stores.map((store) => (
          <li key={store.id}>
            <a
              href={`/admin/${store.id}`}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm transition hover:border-brand-300 hover:shadow"
            >
              <div>
                <p className="font-semibold text-slate-900">{store.name}</p>
                <p className="text-sm text-slate-500">/loja/{store.slug}</p>
              </div>
              <span className="text-slate-400">›</span>
            </a>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <LinkButton href="/admin/onboarding" variant="secondary" fullWidth>
          Cadastrar outro estabelecimento
        </LinkButton>
      </div>
    </main>
  );
}
