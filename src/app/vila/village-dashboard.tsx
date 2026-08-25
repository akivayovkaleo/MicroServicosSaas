'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { TransactionForm } from './transaction-form';
import { TraditionalView } from '@/components/dashboard/TraditionalView';
import { VillageView } from '@/components/dashboard/VillageView';
import { CalendarIcon, PlusIcon, SparklesIcon, UsersIcon } from '@/components/icons';
import { Button, Spinner } from '@/components/ui';
import { Modal } from '@/components/ui/modal';
import {
  COUPLE_SPACE,
  INDIVIDUAL_SPACE,
  currentMonth,
  getSpace,
  invalidateFinanceCache,
  resetFinanceData,
} from '@/lib/finance/store';
import type { SpaceData } from '@/lib/finance/types';

/**
 * Painel do controle financeiro.
 *
 * Duas leituras dos mesmos dados — a Vila e a tabela — alternáveis em um
 * clique, e dois espaços: o dinheiro individual e o da casa. Os dados moram no
 * navegador; nada aqui depende de servidor.
 */

type Mode = 'vila' | 'painel';

export function VillageDashboard() {
  const [spaceId, setSpaceId] = useState(INDIVIDUAL_SPACE);
  const [mode, setMode] = useState<Mode>('vila');
  const [data, setData] = useState<SpaceData | null>(null);
  const [month, setMonth] = useState('');
  const [adding, setAdding] = useState(false);

  const reload = useCallback(() => {
    invalidateFinanceCache();
    setData(getSpace(spaceId));
  }, [spaceId]);

  // O localStorage só existe no navegador; a leitura fica no efeito.
  useEffect(() => {
    setMonth(currentMonth());
    setData(getSpace(spaceId));
  }, [spaceId]);

  if (!data || !month) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  const monthLabel = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T12:00:00Z`));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link href="/" className="text-xs text-slate-400 hover:text-slate-600">
                ← início
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">A Vila</h1>
              <p className="text-sm text-slate-500 first-letter:uppercase">{monthLabel}</p>
            </div>

            <Button onClick={() => setAdding(true)}>
              <PlusIcon className="h-4 w-4" />
              Lançamento
            </Button>
          </div>

          {/* Espaço: individual ou da casa */}
          <div className="mt-4 flex flex-wrap gap-2">
            <SpaceTab
              active={spaceId === INDIVIDUAL_SPACE}
              onClick={() => setSpaceId(INDIVIDUAL_SPACE)}
              icon={<SparklesIcon className="h-4 w-4" />}
              label="Meu Dinheiro"
            />
            <SpaceTab
              active={spaceId === COUPLE_SPACE}
              onClick={() => setSpaceId(COUPLE_SPACE)}
              icon={<UsersIcon className="h-4 w-4" />}
              label="Nossa Casa"
            />
          </div>
        </div>

        {/* Alternância entre as duas leituras */}
        <div className="mx-auto max-w-4xl px-4 pb-4">
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1">
            {(['vila', 'painel'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMode(option)}
                className={`h-9 rounded-lg px-4 text-sm font-semibold transition ${
                  mode === option
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {option === 'vila' ? '🏰 Visão da Vila' : '📊 Painel tradicional'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-5">
        {mode === 'vila' ? (
          <VillageView data={data} month={month} />
        ) : (
          <TraditionalView data={data} month={month} />
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
          <p className="text-xs text-slate-400">
            Protótipo com dados de demonstração salvos neste navegador.
          </p>
          <button
            type="button"
            onClick={() => {
              resetFinanceData();
              reload();
            }}
            className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
          >
            Restaurar dados de exemplo
          </button>
        </div>
      </main>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Novo lançamento"
        description="A vila reage assim que você registra."
      >
        <TransactionForm
          spaceId={spaceId}
          members={data.space.members}
          month={month}
          onSaved={() => {
            setAdding(false);
            reload();
          }}
          onCancel={() => setAdding(false)}
        />
      </Modal>
    </div>
  );
}

function SpaceTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
        active
          ? 'border-brand-500 bg-brand-50 text-brand-800'
          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
