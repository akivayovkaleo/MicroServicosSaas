'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { useAuth } from './auth-provider';
import { Alert, Spinner } from './ui';

/**
 * Auth gate for the panel.
 *
 * It renders a spinner while Firebase resolves the session, a readable message
 * when the environment is not configured, and never the protected content to
 * someone signed out.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading, configError } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user && !configError) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, configError, router, pathname]);

  if (configError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4">
        <Alert tone="error">
          <p className="font-semibold">Configuração incompleta</p>
          <p className="mt-1">{configError}</p>
          <p className="mt-2 text-xs">
            Consulte o <code className="rounded bg-white/60 px-1">README.md</code> para o passo a
            passo.
          </p>
        </Alert>
        <Link href="/" className="mt-4 text-center text-sm text-slate-500 hover:text-slate-800">
          Voltar para o início
        </Link>
      </main>
    );
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  return <>{children}</>;
}
