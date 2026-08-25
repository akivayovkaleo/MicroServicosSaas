'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { useAuth } from '@/components/auth-provider';
import { Alert, Button, Field, Input, Spinner } from '@/components/ui';
import {
  getFirebaseAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from '@/lib/firebase';
import { authErrorMessage } from '@/lib/client/auth-errors';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, configError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const next = searchParams.get('next');

  // Someone already signed in has no business on this screen.
  useEffect(() => {
    if (!loading && user) router.replace(next ?? '/admin');
  }, [loading, user, router, next]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
      router.replace(next ?? '/admin');
    } catch (caught) {
      setError(authErrorMessage(caught));
      setSubmitting(false);
    }
  }

  async function handleReset() {
    if (!email.trim()) {
      setError('Digite seu e-mail para receber o link de redefinição.');
      return;
    }
    setError(null);

    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
      setNotice('Enviamos um link de redefinição para o seu e-mail.');
    } catch (caught) {
      setError(authErrorMessage(caught));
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
        <h1 className="text-xl font-bold text-slate-900">Entrar no painel</h1>
        <p className="mt-1 text-sm text-slate-500">
          Gerencie a agenda do seu estabelecimento.
        </p>

        {configError && (
          <div className="mt-4">
            <Alert tone="error">{configError}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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

          <Field label="Senha" htmlFor="password">
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
          </Field>

          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}

          <Button type="submit" fullWidth size="lg" loading={submitting} disabled={!!configError}>
            Entrar
          </Button>
        </form>

        <button
          type="button"
          onClick={handleReset}
          className="mt-4 w-full text-center text-sm text-slate-500 hover:text-brand-700"
        >
          Esqueci minha senha
        </button>
      </div>

      <p className="mt-6 text-sm text-slate-600">
        Ainda não tem conta?{' '}
        <Link href="/cadastro" className="font-semibold text-brand-700 hover:underline">
          Criar conta grátis
        </Link>
      </p>
    </main>
  );
}

export function LoginForm() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner className="h-8 w-8 text-brand-600" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
