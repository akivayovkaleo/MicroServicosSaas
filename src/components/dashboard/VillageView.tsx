'use client';

import { useMemo, useState } from 'react';

import { VillageScene } from './village-scene';
import { SparklesIcon } from '@/components/icons';
import { Card } from '@/components/ui';
import { getVillageAdvice } from '@/lib/ai/advisor';
import type { VillageInsight } from '@/lib/ai/types';
import { computeVillageState, type Weather } from '@/lib/finance/health';
import { CATEGORIES, type CategoryId, type SpaceData } from '@/lib/finance/types';
import { formatCurrency } from '@/lib/format';

/**
 * A Vila.
 *
 * Traduz o mês em uma cena: cada categoria de gasto é um edifício, o teto do
 * orçamento decide se ele está inteiro, em obras ou em chamas, e o céu resume
 * o conjunto. A ideia é que dê para saber como está o mês antes de ler
 * qualquer número — e que, ao clicar num edifício, o número esteja lá.
 */

const WEATHER_COPY: Record<Weather, { label: string; tone: string; emoji: string }> = {
  prospera: {
    label: 'Economia próspera',
    tone: 'bg-emerald-100 text-emerald-900',
    emoji: '☀️',
  },
  alerta: {
    label: 'Alerta amarelo',
    tone: 'bg-amber-100 text-amber-900',
    emoji: '⛅',
  },
  crise: {
    label: 'Crise na vila',
    tone: 'bg-red-100 text-red-900',
    emoji: '⛈️',
  },
};

const INSIGHT_TONE: Record<VillageInsight['tone'], string> = {
  elogio: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  atencao: 'border-amber-200 bg-amber-50 text-amber-900',
  alerta: 'border-red-200 bg-red-50 text-red-900',
  sugestao: 'border-blue-200 bg-blue-50 text-blue-900',
};

export function VillageView({ data, month }: { data: SpaceData; month: string }) {
  const state = useMemo(() => computeVillageState(data, month), [data, month]);
  const advice = useMemo(() => getVillageAdvice(data, month), [data, month]);
  const [selected, setSelected] = useState<CategoryId | null>(null);

  const weather = WEATHER_COPY[state.weather];
  const detail = selected
    ? state.categories.find((category) => category.categoryId === selected)
    : null;

  return (
    <div className="space-y-4">
      {/* Cena */}
      <Card className="overflow-hidden p-0">
        <div className="relative">
          <VillageScene
            weather={state.weather}
            categories={state.categories}
            goalsProgress={state.goalsProgress}
            selected={selected}
            onSelect={(categoryId) =>
              setSelected((current) => (current === categoryId ? null : categoryId))
            }
          />

          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold shadow-sm ${weather.tone}`}
            >
              {weather.emoji} {weather.label}
            </span>
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-700 shadow-sm">
              Saúde {state.score}/100
            </span>
          </div>
        </div>

        <p className="border-t border-slate-200 px-4 py-2.5 text-center text-xs text-slate-500">
          Toque em um edifício para ver os números daquela categoria.
        </p>
      </Card>

      {/* Detalhe do edifício selecionado */}
      {detail && (
        <Card className="animate-in-up p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {CATEGORIES[detail.categoryId].villageLabel}
              </p>
              <p className="text-lg font-bold text-slate-900">
                {CATEGORIES[detail.categoryId].label}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rounded-lg px-2 py-1 text-sm text-slate-400 hover:bg-slate-100"
            >
              fechar
            </button>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {formatCurrency(detail.spent)}
            </span>
            {detail.limit > 0 && (
              <span className="text-sm text-slate-500">de {formatCurrency(detail.limit)}</span>
            )}
          </div>

          {detail.limit > 0 ? (
            <>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${
                    detail.state === 'estourado'
                      ? 'bg-red-500'
                      : detail.state === 'alerta'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, detail.ratio * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 text-sm text-slate-600">
                {detail.state === 'estourado'
                  ? `Passou ${formatCurrency(detail.spent - detail.limit)} do teto.`
                  : `Restam ${formatCurrency(detail.limit - detail.spent)} até o fim do mês.`}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              Sem teto definido — esta categoria não afeta o clima da vila.
            </p>
          )}
        </Card>
      )}

      {/* Conselheiro */}
      <Card className="p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <SparklesIcon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Conselheiro da vila</p>
            <p className="text-xs text-slate-500">{advice.headline}</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {advice.insights.map((insight) => (
            <div
              key={insight.id}
              className={`rounded-xl border px-3.5 py-3 ${INSIGHT_TONE[insight.tone]}`}
            >
              <p className="text-sm font-semibold">{insight.title}</p>
              <p className="mt-0.5 text-sm opacity-90">{insight.message}</p>
              {insight.action && (
                <button
                  type="button"
                  onClick={() => insight.categoryId && setSelected(insight.categoryId)}
                  className="mt-2 rounded-lg bg-white/70 px-2.5 py-1 text-xs font-semibold"
                >
                  {insight.action}
                </button>
              )}
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          Diagnóstico gerado por regras a partir dos seus números. O módulo já entrega o formato
          que um modelo de linguagem vai preencher — trocar a origem do texto não muda esta tela.
        </p>
      </Card>

      {/* Legenda */}
      <Card className="p-4">
        <p className="mb-2 text-sm font-semibold text-slate-900">O que cada construção significa</p>
        <div className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
          {state.categories.map((category) => (
            <button
              key={category.categoryId}
              type="button"
              onClick={() => setSelected(category.categoryId)}
              className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition hover:bg-slate-50"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: CATEGORIES[category.categoryId].color }}
                />
                <span className="truncate text-slate-600">
                  {CATEGORIES[category.categoryId].villageLabel}
                </span>
              </span>
              <span
                className={`shrink-0 text-xs font-semibold ${
                  category.state === 'estourado'
                    ? 'text-red-600'
                    : category.state === 'alerta'
                      ? 'text-amber-600'
                      : 'text-slate-400'
                }`}
              >
                {category.limit > 0 ? `${Math.round(category.ratio * 100)}%` : '—'}
              </span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
