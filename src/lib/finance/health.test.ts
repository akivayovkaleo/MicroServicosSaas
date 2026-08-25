import { describe, expect, it } from 'vitest';

import {
  categoryState,
  computeSettlement,
  computeVillageState,
  splitAmong,
  transactionsInMonth,
} from './health';
import type { Budget, Goal, SpaceData, Transaction } from './types';

const MONTH = '2026-03';

function tx(partial: Partial<Transaction> & Pick<Transaction, 'amount' | 'categoryId'>): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    spaceId: 'sp',
    date: `${MONTH}-10`,
    description: 'lançamento',
    kind: 'despesa',
    memberId: null,
    ...partial,
  };
}

function data(overrides: Partial<SpaceData> = {}): SpaceData {
  const budgets: Budget[] = [
    { categoryId: 'moradia', limit: 2000 },
    { categoryId: 'alimentacao', limit: 1000 },
    { categoryId: 'lazer', limit: 500 },
  ];
  const goals: Goal[] = [
    { id: 'g1', spaceId: 'sp', name: 'Reserva', target: 10000, saved: 4000, deadline: null, active: true },
  ];

  return {
    space: {
      id: 'sp',
      name: 'Meu Dinheiro',
      kind: 'individual',
      monthlyIncome: 6000,
      members: [{ id: 'm1', name: 'Ana', share: 50, color: '#000' }],
    },
    transactions: [],
    budgets,
    goals,
    ...overrides,
  };
}

describe('transactionsInMonth', () => {
  it('filtra pelo mês, ignorando o resto', () => {
    const transactions = [
      tx({ amount: 10, categoryId: 'lazer', date: '2026-03-01' }),
      tx({ amount: 20, categoryId: 'lazer', date: '2026-02-28' }),
      tx({ amount: 30, categoryId: 'lazer', date: '2026-04-01' }),
    ];
    expect(transactionsInMonth(transactions, MONTH)).toHaveLength(1);
  });
});

describe('categoryState', () => {
  it('classifica pelos limiares de 80% e 100%', () => {
    expect(categoryState(0.5, 100)).toBe('ok');
    expect(categoryState(0.79, 100)).toBe('ok');
    expect(categoryState(0.8, 100)).toBe('alerta');
    expect(categoryState(1, 100)).toBe('alerta');
    expect(categoryState(1.01, 100)).toBe('estourado');
  });

  it('sem teto definido, nunca estoura', () => {
    expect(categoryState(99, 0)).toBe('ok');
  });
});

describe('computeVillageState', () => {
  it('fica próspera com orçamento folgado e meta ativa', () => {
    const state = computeVillageState(
      data({
        transactions: [
          tx({ amount: 1500, categoryId: 'moradia' }),
          tx({ amount: 400, categoryId: 'alimentacao' }),
          tx({ amount: 100, categoryId: 'lazer' }),
        ],
      }),
      MONTH,
    );

    expect(state.weather).toBe('prospera');
    expect(state.totalSpent).toBe(2000);
    expect(state.totalBudget).toBe(3500);
    // Dentro do teto, sem estouro e com meta andando: nota alta.
    expect(state.score).toBe(88);
  });

  it('entra em alerta ao passar de 80% do orçamento', () => {
    const state = computeVillageState(
      data({
        transactions: [
          tx({ amount: 1800, categoryId: 'moradia' }),
          tx({ amount: 800, categoryId: 'alimentacao' }),
          tx({ amount: 350, categoryId: 'lazer' }),
        ],
      }),
      MONTH,
    );

    expect(state.budgetRatio).toBeGreaterThanOrEqual(0.8);
    expect(state.weather).toBe('alerta');
  });

  it('entra em crise quando uma única categoria estoura', () => {
    const state = computeVillageState(
      data({
        transactions: [
          tx({ amount: 200, categoryId: 'moradia' }),
          tx({ amount: 100, categoryId: 'alimentacao' }),
          tx({ amount: 900, categoryId: 'lazer' }), // teto de 500
        ],
      }),
      MONTH,
    );

    expect(state.weather).toBe('crise');
    expect(state.categories.find((c) => c.categoryId === 'lazer')?.state).toBe('estourado');
    // As outras categorias seguem saudáveis: o incêndio é localizado.
    expect(state.categories.find((c) => c.categoryId === 'moradia')?.state).toBe('ok');

    // Uma categoria a 180% derruba a nota, mesmo com o total do mês folgado.
    expect(state.budgetRatio).toBeLessThan(0.5);
    expect(state.score).toBeLessThan(40);
  });

  it('vila parada não é próspera: sem meta ativa, fica em alerta', () => {
    const state = computeVillageState(
      data({
        goals: [],
        transactions: [tx({ amount: 100, categoryId: 'lazer' })],
      }),
      MONTH,
    );
    expect(state.weather).toBe('alerta');
  });

  it('investimento não conta como gasto que estoura orçamento', () => {
    const state = computeVillageState(
      data({
        transactions: [
          tx({ amount: 3000, categoryId: 'investimentos', kind: 'aporte' }),
          tx({ amount: 100, categoryId: 'lazer' }),
        ],
      }),
      MONTH,
    );

    expect(state.invested).toBe(3000);
    expect(state.totalSpent).toBe(100);
    expect(state.weather).toBe('prospera');
  });

  it('calcula o saldo do mês descontando gasto e aporte', () => {
    const state = computeVillageState(
      data({
        transactions: [
          tx({ amount: 6000, categoryId: 'outros', kind: 'receita' }),
          tx({ amount: 2000, categoryId: 'moradia' }),
          tx({ amount: 1000, categoryId: 'investimentos', kind: 'aporte' }),
        ],
      }),
      MONTH,
    );

    expect(state.totalIncome).toBe(6000);
    expect(state.balance).toBe(3000);
  });

  it('mês sem lançamento nenhum não quebra', () => {
    const state = computeVillageState(data(), MONTH);
    expect(state.totalSpent).toBe(0);
    expect(state.budgetRatio).toBe(0);
    expect(Number.isFinite(state.score)).toBe(true);
  });
});

describe('splitAmong', () => {
  it('divide pela participação de cada um', () => {
    const split = splitAmong(1000, [
      { id: 'a', name: 'Ana', share: 60 },
      { id: 'b', name: 'Bruno', share: 40 },
    ]);
    expect(split).toEqual([
      { memberId: 'a', name: 'Ana', amount: 600 },
      { memberId: 'b', name: 'Bruno', amount: 400 },
    ]);
  });

  it('devolve lista vazia quando não há participação definida', () => {
    expect(splitAmong(100, [])).toEqual([]);
    expect(splitAmong(100, [{ id: 'a', name: 'A', share: 0 }])).toEqual([]);
  });
});

describe('computeSettlement', () => {
  it('mostra quem pagou além da própria parte', () => {
    const shared: SpaceData = {
      ...data(),
      space: {
        id: 'sp',
        name: 'Nossa Casa',
        kind: 'casal',
        monthlyIncome: 12000,
        members: [
          { id: 'ana', name: 'Ana', share: 50, color: '#000' },
          { id: 'bruno', name: 'Bruno', share: 50, color: '#111' },
        ],
      },
      transactions: [
        tx({ amount: 2000, categoryId: 'moradia', memberId: 'ana' }),
        tx({ amount: 400, categoryId: 'alimentacao', memberId: 'bruno' }),
      ],
    };

    const settlement = computeSettlement(shared, MONTH);
    const ana = settlement.find((entry) => entry.memberId === 'ana')!;
    const bruno = settlement.find((entry) => entry.memberId === 'bruno')!;

    expect(ana.paid).toBe(2000);
    expect(ana.owed).toBe(1200);
    expect(ana.balance).toBe(800);
    expect(bruno.balance).toBe(-800);
    // O acerto sempre fecha em zero.
    expect(ana.balance + bruno.balance).toBe(0);
  });
});
