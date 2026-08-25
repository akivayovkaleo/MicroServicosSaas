'use client';

import { demoId, readJson, writeJson } from '../demo/storage';
import type { Budget, Goal, SpaceData, Transaction } from './types';

/**
 * Persistência do controle financeiro.
 *
 * Mesmo mecanismo do resto do protótipo: localStorage, sem servidor. Os dois
 * espaços — individual e do casal — vêm semeados com um mês inteiro de
 * lançamentos, porque uma Vila vazia não mostra nada.
 */

const KEY = 'finance';

export const INDIVIDUAL_SPACE = 'meu-dinheiro';
export const COUPLE_SPACE = 'nossa-casa';

interface FinanceData {
  spaces: Record<string, SpaceData>;
}

/** Mês corrente no formato "AAAA-MM". */
export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function day(month: string, dayOfMonth: number): string {
  return `${month}-${String(dayOfMonth).padStart(2, '0')}`;
}

function entry(
  spaceId: string,
  dayOfMonth: number,
  description: string,
  amount: number,
  categoryId: Transaction['categoryId'],
  options: Partial<Pick<Transaction, 'kind' | 'memberId'>> = {},
  month = currentMonth(),
): Transaction {
  return {
    id: demoId('tx'),
    spaceId,
    date: day(month, dayOfMonth),
    description,
    amount,
    kind: options.kind ?? 'despesa',
    categoryId,
    memberId: options.memberId ?? null,
  };
}

/**
 * Espaço individual: mês saudável, com uma categoria já apertada.
 * É o estado "alerta amarelo" — o mais interessante de olhar.
 */
function seedIndividual(month: string): SpaceData {
  const id = INDIVIDUAL_SPACE;
  const budgets: Budget[] = [
    { categoryId: 'moradia', limit: 1800 },
    { categoryId: 'alimentacao', limit: 900 },
    { categoryId: 'lazer', limit: 400 },
    { categoryId: 'transporte', limit: 300 },
    { categoryId: 'saude', limit: 250 },
    { categoryId: 'educacao', limit: 200 },
  ];

  const transactions: Transaction[] = [
    entry(id, 5, 'Salário', 6200, 'outros', { kind: 'receita' }, month),
    entry(id, 5, 'Aluguel', 1500, 'moradia', {}, month),
    entry(id, 6, 'Conta de luz', 180, 'moradia', {}, month),
    entry(id, 8, 'Mercado', 320, 'alimentacao', {}, month),
    entry(id, 9, 'Uber', 46, 'transporte', {}, month),
    entry(id, 11, 'iFood jantar', 78, 'lazer', {}, month),
    entry(id, 12, 'Farmácia', 92, 'saude', {}, month),
    entry(id, 14, 'Mercado', 280, 'alimentacao', {}, month),
    entry(id, 15, 'Cinema', 64, 'lazer', {}, month),
    entry(id, 16, 'Curso de inglês', 190, 'educacao', {}, month),
    entry(id, 18, 'Bar com amigos', 145, 'lazer', {}, month),
    entry(id, 19, 'Gasolina', 210, 'transporte', {}, month),
    entry(id, 20, 'Tesouro Direto', 900, 'investimentos', { kind: 'aporte' }, month),
    entry(id, 21, 'Padaria', 68, 'alimentacao', {}, month),
    entry(id, 22, 'Streaming', 55, 'lazer', {}, month),
  ];

  const goals: Goal[] = [
    {
      id: 'g-reserva',
      spaceId: id,
      name: 'Reserva de emergência',
      target: 18000,
      saved: 11400,
      deadline: null,
      active: true,
    },
    {
      id: 'g-notebook',
      spaceId: id,
      name: 'Notebook novo',
      target: 6000,
      saved: 1800,
      deadline: null,
      active: true,
    },
  ];

  return {
    space: {
      id,
      name: 'Meu Dinheiro',
      kind: 'individual',
      monthlyIncome: 6200,
      members: [{ id: 'ana', name: 'Ana', share: 100, color: '#7C3AED' }],
    },
    transactions,
    budgets,
    goals,
  };
}

/**
 * Espaço do casal: uma categoria estourada de propósito, para a Vila mostrar
 * o incêndio e o acerto de contas ter o que dividir.
 */
function seedCouple(month: string): SpaceData {
  const id = COUPLE_SPACE;
  const budgets: Budget[] = [
    { categoryId: 'moradia', limit: 3200 },
    { categoryId: 'alimentacao', limit: 1600 },
    { categoryId: 'lazer', limit: 700 },
    { categoryId: 'transporte', limit: 600 },
    { categoryId: 'saude', limit: 500 },
  ];

  const transactions: Transaction[] = [
    entry(id, 5, 'Salário Ana', 6200, 'outros', { kind: 'receita', memberId: 'ana' }, month),
    entry(id, 5, 'Salário Bruno', 5400, 'outros', { kind: 'receita', memberId: 'bruno' }, month),
    entry(id, 5, 'Aluguel', 2600, 'moradia', { memberId: 'ana' }, month),
    entry(id, 6, 'Condomínio', 480, 'moradia', { memberId: 'bruno' }, month),
    entry(id, 7, 'Mercado do mês', 890, 'alimentacao', { memberId: 'ana' }, month),
    entry(id, 10, 'Restaurante aniversário', 420, 'lazer', { memberId: 'bruno' }, month),
    entry(id, 12, 'Show', 310, 'lazer', { memberId: 'ana' }, month),
    entry(id, 14, 'Mercado', 340, 'alimentacao', { memberId: 'bruno' }, month),
    entry(id, 15, 'Delivery', 165, 'lazer', { memberId: 'bruno' }, month),
    entry(id, 17, 'Gasolina', 280, 'transporte', { memberId: 'ana' }, month),
    entry(id, 18, 'Plano de saúde', 460, 'saude', { memberId: 'bruno' }, month),
    entry(id, 20, 'Viagem de fim de semana', 520, 'lazer', { memberId: 'ana' }, month),
    entry(id, 22, 'CDB', 1500, 'investimentos', { kind: 'aporte', memberId: 'ana' }, month),
  ];

  const goals: Goal[] = [
    {
      id: 'g-casa',
      spaceId: id,
      name: 'Entrada do apartamento',
      target: 80000,
      saved: 32000,
      deadline: null,
      active: true,
    },
  ];

  return {
    space: {
      id,
      name: 'Nossa Casa',
      kind: 'casal',
      monthlyIncome: 11600,
      members: [
        { id: 'ana', name: 'Ana', share: 55, color: '#7C3AED' },
        { id: 'bruno', name: 'Bruno', share: 45, color: '#0891B2' },
      ],
    },
    transactions,
    budgets,
    goals,
  };
}

function seeded(): FinanceData {
  const month = currentMonth();
  return {
    spaces: {
      [INDIVIDUAL_SPACE]: seedIndividual(month),
      [COUPLE_SPACE]: seedCouple(month),
    },
  };
}

let cache: FinanceData | null = null;

function load(): FinanceData {
  if (cache) return cache;

  const stored = readJson<FinanceData | null>(KEY, null);
  cache = stored ?? seeded();
  if (!stored) writeJson(KEY, cache);
  return cache;
}

function save(data: FinanceData): void {
  cache = data;
  writeJson(KEY, data);
}

export function listSpaces(): SpaceData[] {
  return Object.values(load().spaces);
}

export function getSpace(spaceId: string): SpaceData {
  const data = load();
  return data.spaces[spaceId] ?? data.spaces[INDIVIDUAL_SPACE];
}

export function addTransaction(
  spaceId: string,
  input: Omit<Transaction, 'id' | 'spaceId'>,
): Transaction {
  const data = load();
  const space = data.spaces[spaceId];
  if (!space) throw new Error('Espaço não encontrado.');

  const transaction: Transaction = { ...input, id: demoId('tx'), spaceId };
  space.transactions = [transaction, ...space.transactions];
  save(data);

  return transaction;
}

export function removeTransaction(spaceId: string, transactionId: string): void {
  const data = load();
  const space = data.spaces[spaceId];
  if (!space) return;

  space.transactions = space.transactions.filter(
    (transaction) => transaction.id !== transactionId,
  );
  save(data);
}

export function setBudget(spaceId: string, categoryId: Budget['categoryId'], limit: number): void {
  const data = load();
  const space = data.spaces[spaceId];
  if (!space) return;

  const existing = space.budgets.find((budget) => budget.categoryId === categoryId);
  if (existing) existing.limit = Math.max(0, limit);
  else space.budgets.push({ categoryId, limit: Math.max(0, limit) });

  save(data);
}

export function contributeToGoal(spaceId: string, goalId: string, amount: number): void {
  const data = load();
  const space = data.spaces[spaceId];
  const goal = space?.goals.find((entry) => entry.id === goalId);
  if (!goal) return;

  goal.saved = Math.max(0, goal.saved + amount);
  save(data);
}

/** Repõe o conjunto de demonstração financeiro. */
export function resetFinanceData(): void {
  save(seeded());
}

export function invalidateFinanceCache(): void {
  cache = null;
}
