import type { CategoryId } from '../finance/types';

/**
 * Contratos do módulo de inteligência.
 *
 * Definidos antes de existir modelo por trás: hoje `advisor.ts` produz estes
 * mesmos objetos por regra, e trocar por uma chamada de LLM é reimplementar as
 * funções sem tocar em nenhuma tela. O tipo é a fronteira.
 */

export type InsightTone = 'elogio' | 'atencao' | 'alerta' | 'sugestao';

export interface VillageInsight {
  id: string;
  tone: InsightTone;
  /** Título curto, em linguagem da Vila. */
  title: string;
  /** Diagnóstico em linguagem natural, com números concretos. */
  message: string;
  /** Categoria a que o conselho se refere, quando há uma. */
  categoryId: CategoryId | null;
  /** Ação sugerida, curta o bastante para virar botão. */
  action: string | null;
}

export interface AutoCategorizationSuggestion {
  /** Trecho da descrição que motivou o palpite. */
  matched: string;
  categoryId: CategoryId;
  /** 0 a 1. */
  confidence: number;
}

export interface BudgetWarning {
  categoryId: CategoryId;
  /** Gasto sobre o teto, já projetado até o fim do mês. */
  projectedRatio: number;
  /** Dia do mês em que o teto deve estourar, se o ritmo continuar. */
  breachDay: number | null;
  message: string;
}

/** Resposta completa do conselheiro para um espaço. */
export interface VillageAdvice {
  insights: VillageInsight[];
  warnings: BudgetWarning[];
  /** Frase única, para o topo da tela. */
  headline: string;
}
