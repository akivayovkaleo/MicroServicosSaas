'use client';

import { useEffect } from 'react';

/** Last-resort boundary: a crash still renders something with a way out. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app]', error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-bold text-slate-900">Algo deu errado</h1>
      <p className="mt-2 text-sm text-slate-600">
        Tivemos um problema ao carregar esta página. Tente novamente.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
      >
        Tentar novamente
      </button>
    </main>
  );
}
