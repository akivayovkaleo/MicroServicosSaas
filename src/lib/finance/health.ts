import {
  CATEGORIES,
  SPENDING_CATEGORIES,
  type Budget,
  type CategoryId,
  type Goal,
  type SpaceData,
  type Transaction,
} from './types';

/**
 * Saúde financeira e o clima da Vila.
 *
 * Funções puras: entram lançamentos, orçamentos e metas; sai o estado que a
 * Vila desenha. Nenhum componente calcula nada por conta própria, então a
 * cena e os números nunca contam histórias diferentes.
 */

export type Weather = 'prospera' | 'alerta' | 'crise';

export type CategoryState = 'ok' | 'alerta' | 'estourado';

export interface CategoryHealth {
  categoryId: CategoryId;
  spent: number;
  limit: number;
  /** Gasto sobre o teto. 0 quando não há teto. */
  ratio: number;
  state: CategoryState;
}

export interface VillageState {
  weather: Weather;
  /** 0 a 100: quanto a vila está saudável. */
  score: number;
  totalSpent: number;
  totalBudget: number;
  totalIncome: number;
  /** Receita menos despesa no período. Negativo = a vila consumiu reservas. */
  balance: number;
  /** Quanto foi para investimentos e metas. */
  invested: number;
  budgetRatio: number;
  categories: CategoryHealth[];
  activeGoals: number;
  /** Progresso médio das metas ativas, de 0 a 1. */
  goalsProgress: number;
}

/** Limiares que separam bonança, alerta e crise. */
export const ALERT_THRESHOLD = 0.8;
export const CRISIS_THRESHOLD = 1;

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Lançamentos de um mês ("AAAA-MM"). */
export function transactionsInMonth(
  transactions: Transaction[],
  month: string,
): Transaction[] {
  return transactions.filter((transaction) => monthOf(transaction.date) === month);
}

export function sumBy(
  transactions: Transaction[],
  predicate: (transaction: Transaction) => boolean,
): number {
  return transactions.reduce(
    (total, transaction) => (predicate(transaction) ? total + transaction.amount : total),
    0,
  );
}

function limitFor(budgets: Budget[], categoryId: CategoryId): number {
  return budgets.find((budget) => budget.categoryId === categoryId)?.limit ?? 0;
}

export function categoryState(ratio: number, limit: number): CategoryState {
  if (limit <= 0) return 'ok'; // sem teto não há como estourar
  if (ratio > CRISIS_THRESHOLD) return 'estourado';
  if (ratio >= ALERT_THRESHOLD) return 'alerta';
  return 'ok';
}

/**
 * Estado da Vila num mês.
 *
 * Bonança exige as duas coisas: orçamento abaixo de 80% *e* alguma meta ativa.
 * Gastar pouco sem construir nada não é prosperidade — é uma vila parada.
 */
export function computeVillageState(data: SpaceData, month: string): VillageState {
  const inMonth = transactionsInMonth(data.transactions, month);

  const totalIncome = sumBy(inMonth, (entry) => entry.kind === 'receita');
  const invested = sumBy(inMonth, (entry) => entry.kind === 'aporte');

  const categories: CategoryHealth[] = SPENDING_CATEGORIES.map((categoryId) => {
    const spent = sumBy(
      inMonth,
      (entry) => entry.kind === 'despesa' && entry.categoryId === categoryId,
    );
    const limit = limitFor(data.budgets, categoryId);
    const ratio = limit > 0 ? spent / limit : 0;

    return { categoryId, spent, limit, ratio, state: categoryState(ratio, limit) };
  });

  const totalSpent = categories.reduce((total, category) => total + category.spent, 0);
  const totalBudget = categories.reduce((total, category) => total + category.limit, 0);
  const budgetRatio = totalBudget > 0 ? totalSpent / totalBudget : 0;

  const activeGoalsList = data.goals.filter((goal) => goal.active);
  const goalsProgress =
    activeGoalsList.length === 0
      ? 0
      : activeGoalsList.reduce(
          (total, goal) => total + (goal.target > 0 ? Math.min(1, goal.saved / goal.target) : 0),
          0,
        ) / activeGoalsList.length;

  const weather = computeWeather(budgetRatio, categories, activeGoalsList);

  return {
    weather,
    score: computeScore(budgetRatio, categories, goalsProgress, activeGoalsList.length),
    totalSpent,
    totalBudget,
    totalIncome,
    balance: totalIncome - totalSpent - invested,
    invested,
    budgetRatio,
    categories,
    activeGoals: activeGoalsList.length,
    goalsProgress,
  };
}

function computeWeather(
  budgetRatio: number,
  categories: CategoryHealth[],
  activeGoals: Goal[],
): Weather {
  // Uma única categoria estourada já bota fogo naquele canto da vila.
  const anyBurst = categories.some((category) => category.state === 'estourado');
  if (budgetRatio > CRISIS_THRESHOLD || anyBurst) return 'crise';

  if (budgetRatio >= ALERT_THRESHOLD) return 'alerta';
  if (activeGoals.length === 0) return 'alerta';

  return 'prospera';
}

/**
 * Nota de 0 a 100.
 *
 * Metade vem de respeitar o teto, 30 de não ter categoria estourada e 20 de
 * estar de fato construindo alguma coisa.
 *
 * O componente de orçamento olha o *pior* dos dois: o total do mês e a
 * categoria mais apertada. Sem isso uma taverna a 180% ficaria escondida atrás
 * de um total confortável — que é exatamente o problema que a Vila existe para
 * mostrar. E ficar dentro do planejado vale nota cheia: orçamento é para ser
 * usado, não para ser evitado.
 */
function computeScore(
  budgetRatio: number,
  categories: CategoryHealth[],
  goalsProgress: number,
  activeGoals: number,
): number {
  const withLimit = categories.filter((category) => category.limit > 0);
  const worstRatio = Math.max(budgetRatio, ...withLimit.map((category) => category.ratio), 0);

  const budgetScore = scoreFromRatio(worstRatio);
  const burst = withLimit.filter((category) => category.state === 'estourado').length;
  const burstScore = withLimit.length === 0 ? 30 : 30 * (1 - burst / withLimit.length);
  const goalScore = activeGoals === 0 ? 0 : 20 * goalsProgress;

  return Math.round(Math.min(100, Math.max(0, budgetScore + burstScore + goalScore)));
}

/** 50 pontos dentro do teto, caindo a zero conforme o estouro cresce. */
function scoreFromRatio(ratio: number): number {
  if (ratio <= ALERT_THRESHOLD) return 50;
  if (ratio <= CRISIS_THRESHOLD) {
    return 50 - 25 * ((ratio - ALERT_THRESHOLD) / (CRISIS_THRESHOLD - ALERT_THRESHOLD));
  }
  // Meio orçamento acima do teto zera o componente.
  return Math.max(0, 25 - 25 * (ratio - CRISIS_THRESHOLD) / 0.5);
}

/** Divisão de uma despesa compartilhada entre os membros do espaço. */
export function splitAmong(
  amount: number,
  members: Array<{ id: string; name: string; share: number }>,
): Array<{ memberId: string; name: string; amount: number }> {
  const totalShare = members.reduce((total, member) => total + member.share, 0);
  if (totalShare <= 0 || members.length === 0) return [];

  return members.map((member) => ({
    memberId: member.id,
    name: member.name,
    amount: Math.round((amount * member.share) / totalShare * 100) / 100,
  }));
}

/**
 * Acerto de contas do casal: quem pagou mais do que devia, e quanto tem a
 * receber. É a pergunta que abre a discussão no fim do mês.
 */
export interface Settlement {
  memberId: string;
  name: string;
  paid: number;
  owed: number;
  /** Positivo: tem a receber. Negativo: deve. */
  balance: number;
}

export function computeSettlement(data: SpaceData, month: string): Settlement[] {
  const inMonth = transactionsInMonth(data.transactions, month).filter(
    (entry) => entry.kind === 'despesa',
  );
  const total = inMonth.reduce((sum, entry) => sum + entry.amount, 0);
  const shares = splitAmong(total, data.space.members);

  return data.space.members.map((member) => {
    const paid = sumBy(inMonth, (entry) => entry.memberId === member.id);
    const owed = shares.find((share) => share.memberId === member.id)?.amount ?? 0;

    return {
      memberId: member.id,
      name: member.name,
      paid,
      owed,
      balance: Math.round((paid - owed) * 100) / 100,
    };
  });
}

export function categoryLabel(categoryId: CategoryId): string {
  return CATEGORIES[categoryId].label;
}
