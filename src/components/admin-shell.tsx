'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useAuth } from './auth-provider';
import { useStore } from './store-provider';
import { Alert, ErrorState, Spinner } from './ui';
import {
  CalendarIcon,
  LogOutIcon,
  ScissorsIcon,
  SettingsIcon,
  UserIcon,
  UsersIcon,
} from './icons';
import { cn } from '@/lib/format';

/**
 * Panel chrome: a sidebar on desktop, a bottom tab bar on the phone.
 *
 * The shell also owns the panel-wide loading and error states, so no screen
 * below it ever renders against a half-loaded store.
 */

const NAV = [
  { href: '', label: 'Agenda', icon: CalendarIcon },
  { href: '/servicos', label: 'Serviços', icon: ScissorsIcon, term: 'servicePlural' },
  { href: '/profissionais', label: 'Equipe', icon: UsersIcon, term: 'professionals' },
  { href: '/clientes', label: 'Clientes', icon: UserIcon, term: 'customers' },
  { href: '/configuracoes', label: 'Ajustes', icon: SettingsIcon },
] as const;

export function AdminShell({
  storeId,
  children,
}: {
  storeId: string;
  children: React.ReactNode;
}) {
  const { store, loading, error, reload, vertical } = useStore();
  const { logout } = useAuth();
  const pathname = usePathname();

  const items = NAV.map((item) => ({
    ...item,
    href: `/admin/${storeId}${item.href}`,
    label:
      'term' in item && item.term
        ? (vertical.terms[item.term as keyof typeof vertical.terms] ?? item.label)
        : item.label,
  }));

  function isActive(href: string): boolean {
    const root = `/admin/${storeId}`;
    return href === root ? pathname === root : pathname.startsWith(href);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  if (error || !store) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <ErrorState
          title="Não foi possível abrir o painel"
          message={error ?? 'Estabelecimento não encontrado.'}
          onRetry={() => void reload()}
        />
        <div className="mt-4 text-center">
          <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-800">
            Voltar para meus estabelecimentos
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">
            A
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{store.name}</p>
            <p className="truncate text-xs text-slate-500">/loja/{store.slug}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium capitalize transition',
                isActive(item.href)
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
          >
            <LogOutIcon className="h-5 w-5" />
            Sair
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{store.name}</p>
          <p className="truncate text-xs text-slate-500">/loja/{store.slug}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Sair"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
        >
          <LogOutIcon className="h-5 w-5" />
        </button>
      </header>

      <div className="lg:pl-60">
        {store.plan === 'inativo' && (
          <div className="px-4 pt-4 lg:px-8">
            <Alert tone="warning">
              Os agendamentos online estão desativados. O link público não aceita novas marcações.
            </Alert>
          </div>
        )}
        <main className="px-4 pb-24 pt-5 lg:px-8 lg:pb-10">{children}</main>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition',
              isActive(item.href) ? 'text-brand-700' : 'text-slate-500',
            )}
          >
            <item.icon className="h-5 w-5" />
            <span className="max-w-full truncate px-1 capitalize">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
