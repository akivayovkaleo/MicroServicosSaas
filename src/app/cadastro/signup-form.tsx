'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useAuth } from '@/components/auth-provider';
import { Alert, Button, Field, Input, Spinner } from '@/components/ui';

export function SignupForm() {
  const router = useRouter();
  const { user, loading, configError, isDemo, signup } = useAuth();

  // Instalação self-hosted de uso pessoal pode fechar o cadastro público.
  const signupDisabled = process.env.NEXT_PUBLIC_DISABLE_SIGNUP === 'true';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace('/admin');
  }, [loading, user, router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    setSubmitting(true);

    try {
      await signup(name, email, password);
      // Conta nova ainda não tem loja; /admin encaminha para o onboarding.
      router.replace('/admin');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível criar a conta.');
      setSubmitting(false);
    }
  }

  if (loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">
          A
        </span>
        <span className="text-xl font-bold tracking-tight text-slate-900">Agenda</span>
      </Link>

      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Criar sua conta</h1>
        <p className="mt-1 text-sm text-slate-500">
          Leva menos de dois minutos para colocar sua agenda no ar.
        </p>

        {signupDisabled && (
          <div className="mt-4">
            <Alert tone="warning">
              O cadastro está fechado nesta instalação. Peça um acesso ao responsável ou entre com
              uma conta existente.
            </Alert>
          </div>
        )}

        {configError && (
          <div className="mt-4">
            <Alert tone="error">{configError}</Alert>
          </div>
        )}

        {isDemo && (
          <div className="mt-4">
            <Alert tone="info">
              Modo demonstração: a conta fica salva só neste navegador, sem servidor nem e-mail de
              verificação.
            </Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Field label="Seu nome" htmlFor="name">
            <Input
              id="name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ana Souza"
            />
          </Field>

          <Field label="E-mail" htmlFor="email">
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="voce@exemplo.com"
            />
          </Field>

          <Field label="Senha" htmlFor="password" hint="Mínimo de 6 caracteres.">
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
          </Field>

          {error && <Alert tone="error">{error}</Alert>}

          <Button
            type="submit"
            fullWidth
            size="lg"
            loading={submitting}
            disabled={!!configError || signupDisabled}
          >
            Criar conta
          </Button>
        </form>
      </div>

      <p className="mt-6 text-sm text-slate-600">
        Já tem conta?{' '}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Entrar
        </Link>
      </p>
    </main>
  );
}
