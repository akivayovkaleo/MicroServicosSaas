import Link from 'next/link';

export default function StoreNotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
        🔎
      </span>
      <h1 className="text-xl font-bold text-slate-900">Página de agendamento não encontrada</h1>
      <p className="mt-2 text-sm text-slate-600">
        Confira o link com o estabelecimento. Ele pode ter sido alterado.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        Ir para o início
      </Link>
    </main>
  );
}
