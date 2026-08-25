'use client';

import { useCallback, useEffect, useState } from 'react';

import { BookingFlow } from './booking-flow';
import { ConfirmationScreen } from './confirmation-screen';
import { Landing } from './landing';
import { Spinner } from '@/components/ui';
import { errorMessage } from '@/lib/client/api';
import { fetchPublicStore, type PublicBookingResult } from '@/lib/client/data';
import { isDemoMode } from '@/lib/demo/config';
import type { PublicStorePayload } from '@/lib/public-types';
import { todayInTimeZone } from '@/lib/scheduling/time';

/**
 * Container do link público.
 *
 * Decide entre a página de vendas, o assistente de agendamento e a
 * confirmação. Quando a loja já veio renderizada no servidor, começa pronta;
 * no modo demonstração — em que os dados moram no navegador — busca no
 * localStorage antes de desenhar.
 */

type View = { name: 'landing' } | { name: 'booking'; serviceId?: string };

export function StoreScreen({
  slug,
  initialPayload,
}: {
  slug: string;
  initialPayload: PublicStorePayload | null;
}) {
  const [payload, setPayload] = useState<PublicStorePayload | null>(initialPayload);
  const [loading, setLoading] = useState(!initialPayload);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ name: 'landing' });
  const [result, setResult] = useState<PublicBookingResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchPublicStore(slug);
      if (!data) setError('Estabelecimento não encontrado. Confira o link.');
      else setPayload(data);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!initialPayload) void load();
  }, [initialPayload, load]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
          🔎
        </span>
        <h1 className="text-xl font-bold text-slate-900">
          {error ?? 'Estabelecimento não encontrado'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {isDemoMode()
            ? 'No modo demonstração, o link funciona a partir da loja criada neste navegador.'
            : 'Confira o endereço com o estabelecimento — ele pode ter sido alterado.'}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-6 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Tentar novamente
        </button>
      </main>
    );
  }

  if (result) {
    return (
      <ConfirmationScreen
        store={payload.store}
        terms={payload.terms}
        result={result}
        onRestart={() => {
          setResult(null);
          setView({ name: 'landing' });
          // A loja mudou: um horário a menos. Recarrega antes de mostrar de novo.
          void load();
        }}
      />
    );
  }

  if (view.name === 'booking') {
    return (
      <BookingFlow
        payload={payload}
        initialServiceId={view.serviceId}
        onExit={() => setView({ name: 'landing' })}
        onBooked={setResult}
      />
    );
  }

  return (
    <Landing
      payload={payload}
      today={todayInTimeZone(payload.store.timezone)}
      onBook={(serviceId) => {
        setView({ name: 'booking', serviceId });
        window.scrollTo({ top: 0 });
      }}
    />
  );
}
