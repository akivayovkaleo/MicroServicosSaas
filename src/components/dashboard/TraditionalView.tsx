'use client';

import { useMemo } from 'react';

import { Card, CardHeader, EmptyState } from '@/components/ui';
import { CalendarIcon } from '@/components/icons';
import {
  computeSettlement,
  computeVillageState,
  transactionsInMonth,
} from '@/lib/finance/health';
import { CATEGORIES, type SpaceData } from '@/lib/finance/types';
import { formatCurrency } from '@/lib/format';
import { formatDateBR } from '@/lib/scheduling/time';

/**
 * Painel tradicional.
 *
 * A mesma verdade da Vila, em tabela: o dono do dinheiro precisa dos dois —
 * a cena para sentir o mês num relance, os números para decidir o que cortar.
 * Ambos leem de `computeVillageState`, então não têm como divergir.
 */
export function TraditionalView({ data, month }: { data: SpaceData; month: string }) {
  const state = useMemo(() => computeVillageState(data, month), [data, month]);
  const entries = useMemo(
    () =>
      transactionsInMonth(data.transactions, month).sort((a, b) => b.date.localeCompare(a.date)),
    [data.transactions, month],
  );
  const settlement = useMemo(
    () => (data.space.kind === 'casal' ? computeSettlement(data, month) : []),
    [data, month],
  );

  return (
    <div className="space-y-4">
      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Entrou" value={formatCurrency(state.totalIncome)} tone="text-emerald-600" />
        <Stat label="Saiu" value={formatCurrency(state.totalSpent)} tone="text-slate-900" />
        <Stat label="Investido" value={formatCurrency(state.invested)} tone="text-amber-600" />
        <Stat
          label="Saldo"
          value={formatCurrency(state.balance)}
          tone={state.balance >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
      </div>

      {/* Orçamento por categoria */}
      <Card>
        <CardHeader
          title="Orçamento por categoria"
          description={`${Math.round(state.budgetRatio * 100)}% do total planejado já foi usado.`}
        />
        <div className="space-y-3 p-5">
          {state.categories.map((category) => {
            const meta = CATEGORIES[category.categoryId];
            const percent = category.limit > 0 ? Math.min(100, category.ratio * 100) : 0;

            return (
              <div key={category.categoryId}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    {meta.label}
                  </span>
                  <span className="tabular-nums text-slate-600">
                    {formatCurrency(category.spent)}
                    {category.limit > 0 && (
                      <span className="text-slate-400"> / {formatCurrency(category.limit)}</span>
                    )}
                  </span>
                </div>

                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      category.state === 'estourado'
                        ? 'bg-red-500'
                        : category.state === 'alerta'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Metas */}
      <Card>
        <CardHeader title="Metas" description="O que a mina de ouro está construindo." />
        {data.goals.length === 0 ? (
          <EmptyState
            title="Nenhuma meta ativa"
            message="Sem objetivo definido, a vila para de crescer mesmo com as contas em dia."
          />
        ) : (
          <div className="space-y-4 p-5">
            {data.goals.map((goal) => {
              const progress = goal.target > 0 ? Math.min(1, goal.saved / goal.target) : 0;
              return (
                <div key={goal.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800">{goal.name}</span>
                    <span className="tabular-nums text-slate-600">
                      {formatCurrency(goal.saved)}
                      <span className="text-slate-400"> / {formatCurrency(goal.target)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${progress * 100}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {Math.round(progress * 100)}% concluído
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Acerto de contas do casal */}
      {settlement.length > 0 && (
        <Card>
          <CardHeader
            title="Acerto de contas"
            description="Quem pagou além da própria parte neste mês."
          />
          <div className="divide-y divide-slate-200">
            {settlement.map((member) => (
              <div key={member.memberId} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="font-medium text-slate-800">{member.name}</p>
                  <p className="text-xs text-slate-500">
                    Pagou {formatCurrency(member.paid)} · devia {formatCurrency(member.owed)}
                  </p>
                </div>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    member.balance >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {member.balance >= 0
                    ? `+${formatCurrency(member.balance)}`
                    : formatCurrency(member.balance)}
                </span>
              </div>
            ))}
          </div>
          <p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
            Quem está no positivo tem a receber; quem está no negativo deve a diferença.
          </p>
        </Card>
      )}

      {/* Extrato */}
      <Card>
        <CardHeader title="Extrato do mês" description={`${entries.length} lançamentos.`} />
        {entries.length === 0 ? (
          <EmptyState
            icon={<CalendarIcon className="mx-auto h-10 w-10" />}
            title="Nenhum lançamento neste mês"
            message="Registre uma entrada ou uma despesa para a vila começar a reagir."
          />
        ) : (
          <div className="divide-y divide-slate-200">
            {entries.map((entry) => {
              const meta = CATEGORIES[entry.categoryId];
              const member = data.space.members.find((entryMember) => entryMember.id === entry.memberId);
              const positive = entry.kind === 'receita';

              return (
                <div key={entry.id} className="flex items-center gap-3 px-5 py-3">
                  <span
                    className="h-8 w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {entry.description}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {formatDateBR(entry.date)} · {meta.label}
                      {member && ` · ${member.name}`}
                      {entry.kind === 'aporte' && ' · aporte'}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      positive ? 'text-emerald-600' : 'text-slate-900'
                    }`}
                  >
                    {positive ? '+' : '−'}
                    {formatCurrency(entry.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg font-bold tabular-nums ${tone}`}>{value}</p>
    </Card>
  );
}
