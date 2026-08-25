export function ConfigMissing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-bold text-slate-900">Agendamento indisponível</h1>
      <p className="mt-2 text-sm text-slate-600">
        O sistema ainda não está conectado ao banco de dados. Se você é o responsável, preencha as
        variáveis do Firebase no arquivo <code className="rounded bg-slate-100 px-1">.env.local</code>{' '}
        conforme o <code className="rounded bg-slate-100 px-1">README.md</code>.
      </p>
    </main>
  );
}
