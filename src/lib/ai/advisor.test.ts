import { describe, expect, it } from 'vitest';

import { buildBudgetWarnings, getVillageAdvice, suggestCategory } from './advisor';
import { computeVillageState } from '../finance/health';
import type { SpaceData, Transaction } from '../finance/types';

const MONTH = '2026-03';
/** Dia 20 de 31: metade do mês para trás, projeção já confiável. */
const NOW = new Date(2026, 2, 20, 12);

function tx(amount: number, categoryId: Transaction['categoryId'], kind: Transaction['kind'] = 'despesa'): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    spaceId: 'sp',
    date: `${MONTH}-10`,
    description: 'x',
    amount,
    kind,
    categoryId,
    memberId: null,
  };
}

function data(transactions: Transaction[], goalsActive = true): SpaceData {
  return {
    space: {
      id: 'sp',
      name: 'Meu Dinheiro',
      kind: 'individual',
      monthlyIncome: 6000,
      members: [{ id: 'm1', name: 'Ana', share: 100, color: '#000' }],
    },
    transactions,
    budgets: [
      { categoryId: 'moradia', limit: 2000 },
      { categoryId: 'lazer', limit: 500 },
    ],
    goals: goalsActive
      ? [{ id: 'g', spaceId: 'sp', name: 'Reserva', target: 1000, saved: 800, deadline: null, active: true }]
      : [],
  };
}

describe('suggestCategory', () => {
  it('reconhece descrições comuns', () => {
    expect(suggestCategory('Aluguel março')?.categoryId).toBe('moradia');
    expect(suggestCategory('Mercado Extra')?.categoryId).toBe('alimentacao');
    expect(suggestCategory('iFood jantar')?.categoryId).toBe('lazer');
    expect(suggestCategory('Uber para o trabalho')?.categoryId).toBe('transporte');
  });

  it('ignora acento na descrição e na palavra-chave', () => {
    expect(suggestCategory('FARMACIA popular')?.categoryId).toBe('saude');
    expect(suggestCategory('Farmácia popular')?.categoryId).toBe('saude');
    expect(suggestCategory('conta de água')?.categoryId).toBe('moradia');
  });

  it('devolve null quando não reconhece nada', () => {
    expect(suggestCategory('xyzabc')).toBeNull();
    expect(suggestCategory('')).toBeNull();
  });

  it('confia mais em descrição curta e específica', () => {
    const curta = suggestCategory('Netflix')!;
    const longa = suggestCategory('pagamento recorrente do streaming Netflix da família toda')!;
    expect(curta.confidence).toBeGreaterThan(longa.confidence);
  });
});

describe('buildBudgetWarnings', () => {
  it('avisa quando o teto já foi ultrapassado', () => {
    const state = computeVillageState(data([tx(900, 'lazer')]), MONTH);
    const warnings = buildBudgetWarnings(state, NOW);

    expect(warnings).toHaveLength(1);
    expect(warnings[0].categoryId).toBe('lazer');
    expect(warnings[0].message).toContain('passou do teto');
  });

  it('projeta o estouro antes de ele acontecer', () => {
    // 60% do teto no dia 20 projeta 93% — ainda dentro, sem aviso.
    const dentro = computeVillageState(data([tx(300, 'lazer')]), MONTH);
    expect(buildBudgetWarnings(dentro, NOW)).toHaveLength(0);

    // 80% no dia 20 projeta 124%: vira aviso mesmo sem ter estourado ainda.
    const projetado = computeVillageState(data([tx(400, 'lazer')]), MONTH);
    const warnings = buildBudgetWarnings(projetado, NOW);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].projectedRatio).toBeGreaterThan(1);
    expect(warnings[0].message).toContain('ritmo atual');
  });

  it('não inventa aviso para categoria sem teto', () => {
    const state = computeVillageState(data([tx(9000, 'transporte')]), MONTH);
    expect(buildBudgetWarnings(state, NOW)).toHaveLength(0);
  });
});

describe('getVillageAdvice', () => {
  it('abre com o incêndio quando há categoria estourada', () => {
    const advice = getVillageAdvice(data([tx(900, 'lazer')]), MONTH, NOW);

    expect(advice.headline).toContain('incêndio');
    expect(advice.insights[0].tone).toBe('alerta');
    expect(advice.insights[0].categoryId).toBe('lazer');
    // O conselho precisa trazer número concreto, não conselho genérico.
    expect(advice.insights[0].message).toMatch(/\d+%/);
    expect(advice.insights[0].message).toContain('R$');
  });

  it('celebra o mês que fechou no azul', () => {
    const advice = getVillageAdvice(
      data([tx(6000, 'outros', 'receita'), tx(1000, 'moradia')]),
      MONTH,
      NOW,
    );

    const saldo = advice.insights.find((insight) => insight.id === 'saldo')!;
    expect(saldo.tone).toBe('elogio');
    expect(saldo.message).toContain('sobraram');
  });

  it('aponta o vermelho quando se gasta mais do que entra', () => {
    const advice = getVillageAdvice(
      data([tx(1000, 'outros', 'receita'), tx(1800, 'moradia')]),
      MONTH,
      NOW,
    );

    const saldo = advice.insights.find((insight) => insight.id === 'saldo')!;
    expect(saldo.tone).toBe('alerta');
    expect(saldo.message).toContain('superaram');
  });

  it('cobra uma meta quando a vila está parada', () => {
    const advice = getVillageAdvice(data([tx(100, 'lazer')], false), MONTH, NOW);

    expect(advice.headline).toContain('parada');
    expect(advice.insights.some((insight) => insight.id === 'sem-meta')).toBe(true);
  });

  it('elogia quando a vila está próspera', () => {
    const advice = getVillageAdvice(data([tx(200, 'moradia'), tx(50, 'lazer')]), MONTH, NOW);
    expect(advice.headline).toContain('próspera');
  });

  it('nunca devolve conselho vazio', () => {
    const advice = getVillageAdvice(data([]), MONTH, NOW);
    expect(advice.headline.length).toBeGreaterThan(0);
    expect(advice.insights.length).toBeGreaterThan(0);
  });
});
