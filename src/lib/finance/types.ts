/**
 * Modelo do controle financeiro.
 *
 * Os nomes são de finanças, não de jogo: a Vila é uma forma de *ler* estes
 * dados, não um formato de armazenamento. Trocar a metáfora visual não deveria
 * exigir migração nenhuma.
 */

export type SpaceKind = 'individual' | 'casal';

export interface Member {
  id: string;
  name: string;
  /** Participação nas despesas compartilhadas, em pontos percentuais. */
  share: number;
  color: string;
}

export interface Space {
  id: string;
  name: string;
  kind: SpaceKind;
  members: Member[];
  /** Renda mensal somada do espaço. */
  monthlyIncome: number;
}

export type CategoryId =
  | 'moradia'
  | 'alimentacao'
  | 'lazer'
  | 'transporte'
  | 'saude'
  | 'educacao'
  | 'investimentos'
  | 'outros';

/** Edifícios da Vila. Cada categoria acende um deles. */
export type BuildingId =
  | 'castelo'
  | 'moinho'
  | 'taverna'
  | 'estabulo'
  | 'boticario'
  | 'biblioteca'
  | 'mina'
  | 'armazem';

export interface Category {
  id: CategoryId;
  label: string;
  /** Como o morador chamaria isso dentro da Vila. */
  villageLabel: string;
  building: BuildingId;
  color: string;
}

export type EntryKind = 'despesa' | 'receita' | 'aporte';

export interface Transaction {
  id: string;
  spaceId: string;
  /** "AAAA-MM-DD". */
  date: string;
  description: string;
  /** Sempre positivo; o sinal vem de `kind`. */
  amount: number;
  kind: EntryKind;
  categoryId: CategoryId;
  /** Quem pagou. null = despesa da casa, sem dono. */
  memberId: string | null;
}

export interface Budget {
  categoryId: CategoryId;
  /** Teto mensal. 0 = sem teto definido. */
  limit: number;
}

export interface Goal {
  id: string;
  spaceId: string;
  name: string;
  target: number;
  saved: number;
  /** "AAAA-MM-DD" ou null quando não há prazo. */
  deadline: string | null;
  active: boolean;
}

export interface SpaceData {
  space: Space;
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
}

export const CATEGORIES: Record<CategoryId, Category> = {
  moradia: {
    id: 'moradia',
    label: 'Moradia',
    villageLabel: 'Castelo',
    building: 'castelo',
    color: '#7C3AED',
  },
  alimentacao: {
    id: 'alimentacao',
    label: 'Alimentação',
    villageLabel: 'Moinho e feira',
    building: 'moinho',
    color: '#D97706',
  },
  lazer: {
    id: 'lazer',
    label: 'Lazer',
    villageLabel: 'Taverna e praça',
    building: 'taverna',
    color: '#DB2777',
  },
  transporte: {
    id: 'transporte',
    label: 'Transporte',
    villageLabel: 'Estábulo',
    building: 'estabulo',
    color: '#0891B2',
  },
  saude: {
    id: 'saude',
    label: 'Saúde',
    villageLabel: 'Boticário',
    building: 'boticario',
    color: '#059669',
  },
  educacao: {
    id: 'educacao',
    label: 'Educação',
    villageLabel: 'Biblioteca',
    building: 'biblioteca',
    color: '#2563EB',
  },
  investimentos: {
    id: 'investimentos',
    label: 'Investimentos',
    villageLabel: 'Mina de ouro',
    building: 'mina',
    color: '#CA8A04',
  },
  outros: {
    id: 'outros',
    label: 'Outros',
    villageLabel: 'Armazém',
    building: 'armazem',
    color: '#64748B',
  },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

/** Categorias que representam gasto — investimento não estoura orçamento. */
export const SPENDING_CATEGORIES: CategoryId[] = CATEGORY_IDS.filter(
  (id) => id !== 'investimentos',
);
