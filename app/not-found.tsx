import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl font-bold text-slate-200">404</p>
      <h1 className="mt-3 text-xl font-bold text-slate-900">Página não encontrada</h1>
      <p className="mt-2 text-sm text-slate-600">
        O endereço que você abriu não existe ou foi movido.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
      >
        Voltar para o início
      </Link>
    </main>
  );
}
