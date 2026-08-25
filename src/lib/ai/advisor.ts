import { computeVillageState, type VillageState } from '../finance/health';
import { CATEGORIES, type CategoryId, type SpaceData } from '../finance/types';
import { formatCurrency } from '../format';
import type {
  AutoCategorizationSuggestion,
  BudgetWarning,
  VillageAdvice,
  VillageInsight,
} from './types';

/**
 * Conselheiro da Vila.
 *
 * Simulado: nenhuma chamada de rede, nenhuma chave de API. As frases são
 * montadas a partir dos números reais do espaço, então já dizem coisas
 * verdadeiras — e é justamente por isso que dá para trocar por um LLM depois
 * sem mudar nada na interface. O que mudaria é a origem do texto, não o
 * formato nem o lugar onde ele aparece.
 */

/** Dia do mês, usado para projetar o ritmo de gasto. */
function dayOfMonth(now: Date): number {
  return now.getDate();
}

function daysInMonth(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

/**
 * Projeta o gasto do mês inteiro a partir do ritmo até agora.
 * Nos primeiros dias a projeção é ruidosa demais para valer conselho.
 */
function projectRatio(ratio: number, now: Date): number {
  const elapsed = dayOfMonth(now);
  const total = daysInMonth(now);
  if (elapsed < 5) return ratio;
  return (ratio / elapsed) * total;
}

export function buildBudgetWarnings(state: VillageState, now = new Date()): BudgetWarning[] {
  const warnings: BudgetWarning[] = [];

  for (const category of state.categories) {
    if (category.limit <= 0) continue;

    const projected = projectRatio(category.ratio, now);
    if (projected <= 1) continue;

    const label = CATEGORIES[category.categoryId];
    const total = daysInMonth(now);
    const elapsed = dayOfMonth(now);

    // Em que dia o teto é ultrapassado, mantido o ritmo atual.
    const dailyRate = category.ratio / Math.max(1, elapsed);
    const breachDay = dailyRate > 0 ? Math.ceil(1 / dailyRate) : null;

    warnings.push({
      categoryId: category.categoryId,
      projectedRatio: projected,
      breachDay: breachDay && breachDay <= total ? breachDay : null,
      message:
        category.ratio > 1
          ? `${label.villageLabel} já passou do teto: ${formatCurrency(category.spent)} de ${formatCurrency(category.limit)}.`
          : `No ritmo atual, ${label.villageLabel.toLowerCase()} fecha o mês em ${Math.round(projected * 100)}% do teto.`,
    });
  }

  return warnings.sort((a, b) => b.projectedRatio - a.projectedRatio);
}

/**
 * Diagnóstico da Vila em linguagem natural.
 *
 * Assinatura pensada para virar `await` quando houver um modelo atrás; hoje
 * resolve na hora.
 */
export function getVillageAdvice(
  data: SpaceData,
  month: string,
  now = new Date(),
): VillageAdvice {
  const state = computeVillageState(data, month);
  const warnings = buildBudgetWarnings(state, now);
  const insights: VillageInsight[] = [];

  // O pior estouro merece o primeiro conselho, com número e prazo.
  const worst = state.categories
    .filter((category) => category.limit > 0)
    .sort((a, b) => b.ratio - a.ratio)[0];

  if (worst && worst.ratio > 1) {
    const label = CATEGORIES[worst.categoryId];
    const excess = Math.round((worst.ratio - 1) * 100);

    insights.push({
      id: `estouro-${worst.categoryId}`,
      tone: 'alerta',
      title: `${label.villageLabel} em chamas`,
      message: `${label.villageLabel} gastou ${excess}% a mais que o combinado neste mês — ${formatCurrency(worst.spent)} contra um teto de ${formatCurrency(worst.limit)}. Aconselho segurar novos gastos aqui até virar o mês.`,
      categoryId: worst.categoryId,
      action: `Revisar ${label.label.toLowerCase()}`,
    });
  } else if (worst && worst.ratio >= 0.8) {
    const label = CATEGORIES[worst.categoryId];
    insights.push({
      id: `atencao-${worst.categoryId}`,
      tone: 'atencao',
      title: `${label.villageLabel} sob pressão`,
      message: `${label.villageLabel} já consumiu ${Math.round(worst.ratio * 100)}% do teto. Sobram ${formatCurrency(Math.max(0, worst.limit - worst.spent))} até o fim do mês.`,
      categoryId: worst.categoryId,
      action: null,
    });
  }

  // Saldo: o que efetivamente sobrou depois de tudo.
  if (state.totalIncome > 0) {
    const positive = state.balance >= 0;
    insights.push({
      id: 'saldo',
      tone: positive ? 'elogio' : 'alerta',
      title: positive ? 'Os cofres cresceram' : 'A vila consumiu reservas',
      message: positive
        ? `Entraram ${formatCurrency(state.totalIncome)} e sobraram ${formatCurrency(state.balance)} depois de gastos e aportes.`
        : `As despesas superaram a arrecadação em ${formatCurrency(Math.abs(state.balance))}. É disso que a vila está vivendo.`,
      categoryId: null,
      action: positive ? 'Aumentar aporte na mina' : 'Cortar um gasto grande',
    });
  }

  // Metas: a mina de ouro só cresce se houver aporte.
  if (state.activeGoals === 0) {
    insights.push({
      id: 'sem-meta',
      tone: 'sugestao',
      title: 'Nenhuma construção em andamento',
      message:
        'Não há meta ativa. Uma vila sem obra não empobrece, mas também não cresce — defina um objetivo para a mina de ouro voltar a render.',
      categoryId: 'investimentos',
      action: 'Criar uma meta',
    });
  } else if (state.goalsProgress >= 0.75) {
    insights.push({
      id: 'meta-perto',
      tone: 'elogio',
      title: 'Obra quase pronta',
      message: `Suas metas estão ${Math.round(state.goalsProgress * 100)}% concluídas. Falta pouco para a inauguração.`,
      categoryId: 'investimentos',
      action: null,
    });
  }

  // Categoria mais folgada: onde há espaço para respirar.
  const roomiest = state.categories
    .filter((category) => category.limit > 0 && category.ratio < 0.5)
    .sort((a, b) => a.ratio - b.ratio)[0];

  if (roomiest && insights.length < 4) {
    const label = CATEGORIES[roomiest.categoryId];
    insights.push({
      id: `folga-${roomiest.categoryId}`,
      tone: 'sugestao',
      title: `${label.villageLabel} com folga`,
      message: `Sobram ${formatCurrency(roomiest.limit - roomiest.spent)} em ${label.label.toLowerCase()}. Dá para remanejar parte disso para a mina de ouro.`,
      categoryId: roomiest.categoryId,
      action: null,
    });
  }

  return { insights, warnings, headline: buildHeadline(state) };
}

function buildHeadline(state: VillageState): string {
  if (state.weather === 'crise') {
    const burning = state.categories.filter((category) => category.state === 'estourado').length;
    return burning === 1
      ? 'Há um incêndio na vila: uma categoria passou do teto.'
      : `Há ${burning} focos de incêndio na vila neste mês.`;
  }

  if (state.weather === 'alerta') {
    return state.activeGoals === 0
      ? 'A vila está estável, mas parada: nenhuma obra em andamento.'
      : `O céu fechou: ${Math.round(state.budgetRatio * 100)}% do orçamento já foi usado.`;
  }

  return `Vila próspera: ${Math.round(state.budgetRatio * 100)}% do orçamento usado e obras em andamento.`;
}

/**
 * Palpite de categoria a partir da descrição do lançamento.
 *
 * Dicionário de palavras-chave — o suficiente para o protótipo mostrar o
 * comportamento. Um modelo entraria aqui devolvendo o mesmo tipo.
 */
const KEYWORDS: Array<{ words: string[]; categoryId: CategoryId }> = [
  { words: ['aluguel', 'condominio', 'condomínio', 'iptu', 'luz', 'agua', 'água', 'internet'], categoryId: 'moradia' },
  { words: ['mercado', 'supermercado', 'padaria', 'feira', 'acougue', 'açougue', 'hortifruti'], categoryId: 'alimentacao' },
  { words: ['restaurante', 'bar', 'cinema', 'ifood', 'delivery', 'show', 'streaming', 'netflix'], categoryId: 'lazer' },
  { words: ['uber', 'gasolina', 'combustivel', 'combustível', 'onibus', 'ônibus', 'metro', 'metrô', 'estacionamento'], categoryId: 'transporte' },
  { words: ['farmacia', 'farmácia', 'medico', 'médico', 'plano de saude', 'dentista', 'academia'], categoryId: 'saude' },
  { words: ['curso', 'faculdade', 'livro', 'escola', 'mensalidade'], categoryId: 'educacao' },
  { words: ['tesouro', 'cdb', 'acoes', 'ações', 'investimento', 'aporte', 'poupanca', 'poupança'], categoryId: 'investimentos' },
];

export function suggestCategory(description: string): AutoCategorizationSuggestion | null {
  const normalized = description
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

  for (const entry of KEYWORDS) {
    const hit = entry.words.find((word) => {
      const plain = word.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return normalized.includes(plain);
    });

    if (hit) {
      // Descrição curta e específica dá mais confiança que um texto longo.
      const confidence = normalized.length <= 24 ? 0.92 : 0.75;
      return { matched: hit, categoryId: entry.categoryId, confidence };
    }
  }

  return null;
}
