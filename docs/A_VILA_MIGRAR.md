# A Vila — este código pertence ao seu outro projeto

**A Vila não faz parte da plataforma de agendamento.** São dois produtos
distintos, com públicos, preços e roteiros próprios.

O código dela acabou escrito neste repositório por engano. Este documento
existe para você levá-lo daqui para o projeto de A Vila — e para a
especificação da v2 não se perder no caminho.

---

## O que está aqui

| Pasta | Linhas | O que é |
| --- | --- | --- |
| `src/lib/finance/` | ~700 | Modelo financeiro e saúde da vila — puro, testado |
| `src/lib/ai/` | ~380 | Contratos de IA e o conselheiro simulado |
| `src/components/dashboard/` | ~940 | `VillageView`, `TraditionalView` e a cena SVG |
| `src/app/vila/` | ~640 | Página, painel e formulário de lançamento |

Cerca de **2.660 linhas**, mais os testes em `src/lib/finance/health.test.ts` e
`src/lib/ai/advisor.test.ts` (26 testes).

## Sai limpo

Medi o acoplamento antes de escrever isto:

- **A plataforma de agendamento não importa nada da Vila.** Zero. Testado de
  verdade: removendo as quatro pastas, `npm run build` compila limpo,
  `npm run typecheck` não acusa nada e passam 68 dos 94 testes — os 26 que
  faltam são justamente os da Vila, que saem junto.
- **A Vila importa pouquíssima coisa de fora do próprio domínio**, e nada de
  regra de negócio:

| Importado de | O que usa |
| --- | --- |
| `@/components/ui` e `@/components/ui/modal` | `Button`, `Card`, `Field`, `Input`, `Select`, `Toggle`, `Alert`, `Modal`, `Spinner`, `EmptyState` |
| `@/components/icons` | Uns dez ícones SVG |
| `@/lib/format` | `formatCurrency`, `cn` |
| `@/lib/scheduling/time` | **uma função**: `formatDateBR` |
| `@/lib/demo/storage` | `readJson`, `writeJson`, `demoId` — auxiliares de `localStorage` |

## Como migrar

1. Copie as quatro pastas para o projeto de A Vila.
2. Leve junto `src/lib/format.ts` e `src/lib/demo/storage.ts`, ou aponte os
   imports para os equivalentes que já existirem lá.
3. `formatDateBR` são cinco linhas — copie para um utilitário de data do outro
   projeto em vez de arrastar `lib/scheduling/` inteiro, que é do agendamento.
4. As primitivas de `components/ui` são genéricas (Tailwind puro, sem regra de
   agendamento). Copie as que usar ou substitua pelas do outro projeto.
5. Copie os dois arquivos de teste e `docs/GUIA_VILA.md`.

Depois disso, remova as pastas daqui e o aviso do `README.md`.

---

## Bloco 3 — A Vila v2: Renascença e progressão

**Correção de rota.** A v1 é uma cena passiva medieval-fantasia que só reage
aos números. O que se quer é outra coisa: uma vila que **você constrói**, como
em Clash of Clans, com arquitetura **renascentista italiana** — e não medieval.

### 3.1 A diferença entre v1 e v2

| | v1 (atual) | v2 (alvo) |
| --- | --- | --- |
| Papel do usuário | Observa | Constrói e escolhe |
| Construções | Fixas | Níveis 1–5, variantes escolhíveis |
| Estética | Medieval genérica: torres pontudas, palha, ameias | Renascença italiana: cúpulas, arcadas, palazzos |
| Progresso | Nenhum | Florins, níveis, desbloqueios |
| Memória | Só o mês atual | Histórico acumulado |

### 3.2 A regra de design que não pode ser quebrada

Em Clash of Clans você gasta recurso para construir — gastar é bom.

**Aqui, gastar dinheiro real nunca pode ser recompensado.** Se a vila crescer
com volume de gasto, o produto vira um incentivo a torrar dinheiro, que é o
oposto do que ele existe para fazer.

Então a moeda do jogo (**florins**) vem só de disciplina:

| Ação | Florins |
| --- | --- |
| Fechar o mês dentro do teto de uma categoria | +10 por categoria |
| Fechar o mês com saldo positivo | +30 |
| Bater uma meta | +100 |
| Manter uma categoria no teto por 3 meses seguidos | +50 (bônus de sequência) |
| Estourar uma categoria | −20 |

Florins não compram nada fora da vila e não têm valor real. Servem para subir
nível e trocar a estética.

### 3.3 Arquitetura renascentista — o que é e o que não é

Referência: Florença e Veneza, séculos XV e XVI.

**Elementos que definem o estilo:**

- **Cúpula** sobre tambor octogonal (Duomo de Brunelleschi) — o símbolo maior.
- **Arco de meio-ponto** (semicírculo perfeito), nunca ogival.
- **Loggia**: galeria aberta de arcos sobre colunas finas.
- **Palazzo**: base em pedra rusticada, andares superiores lisos, **cornija
  pesada** no topo, janelas bíforas em arco.
- **Campanile** quadrado de topo plano ou com pequena cúpula.
- **Telha de barro** em plano suave — não telhado íngreme escuro.
- **Simetria e proporção** visíveis: eixos, repetição regular de vãos.
- **Praça** (piazza) com fonte, obelisco ou estátua ao centro.

**Elementos a eliminar da v1 (são medievais, não renascentistas):**

- Torres cônicas pontudas.
- Ameias e merlões (aquele desenho de "castelinho").
- Palha, madeira torta, muralha de pedra bruta.
- Moinho de vento de pás de madeira.

**Paleta:**

| Cor | Uso | Hex sugerido |
| --- | --- | --- |
| Terracota | Telhas | `#C1664B` |
| Ocre | Reboco das fachadas | `#D9A55C` |
| Creme | Fachadas nobres | `#EFE3CC` |
| Pietra serena | Cornijas, colunas, molduras | `#8C96A3` |
| Verde-oliva | Ciprestes e vegetação | `#5C6B4A` |
| Azul-lápis | Céu e detalhes | `#3E6FA8` |
| Ouro velho | Cúpulas e estátuas | `#C9A227` |

O céu continua contando o mês (bonança, alerta, crise) — isso funciona e fica.

### 3.4 Catálogo de construções

Cada categoria vira um edifício renascentista, com variantes que o usuário
escolhe. **A variante é só estética** — não muda regra nenhuma, e é justamente
por isso que dá para deixar o usuário escolher sem quebrar nada.

| Categoria | Construção | Variantes | Referência real |
| --- | --- | --- | --- |
| Moradia | **Palazzo** | Palazzo, Villa, Casa da Guilda | Palazzo Medici Riccardi |
| Alimentação | **Mercato** | Loggia do mercado, Horta murada, Padaria | Loggia del Mercato Nuovo |
| Lazer | **Teatro** | Teatro, Piazza com fonte, Jardim | Teatro Olimpico, Fonte de Netuno |
| Transporte | **Ponte** | Ponte coberta, Estábulo com arcada, Porto | Ponte Vecchio |
| Saúde | **Ospedale** | Ospedale, Boticário, Banhos | Ospedale degli Innocenti |
| Educação | **Biblioteca** | Biblioteca, Universidade, Ateliê | Biblioteca Laurenziana |
| Investimentos | **Banco** | Banco, Casa da Moeda, Tesouro | Banco dei Medici |
| Outros | **Fondaco** | Armazém, Torre do relógio | Fondaco dei Tedeschi |

O **Duomo** (a cúpula) não pertence a nenhuma categoria: é o marco central da
praça e só aparece quando a vila inteira atinge nível médio 4. É a recompensa
de longo prazo.

### 3.5 Os cinco níveis

O mesmo edifício, cinco vezes. É o que dá sensação de progresso.

| Nível | Como fica | Como se chega |
| --- | --- | --- |
| **1** | Fundação em pedra e andaime | Inicial |
| **2** | Térreo fechado, porta em arco | 1 mês no teto |
| **3** | Segundo andar, janelas bíforas | 3 meses no teto |
| **4** | Cornija, loggia lateral, telhado de terracota | 6 meses no teto |
| **5** | Cúpula ou torre, estátua, fachada em mármore | 12 meses no teto |

Subir de nível custa florins **e** exige a sequência de meses. Só dinheiro não
compra: é preciso ter mantido a categoria em ordem.

**Estourar o teto derruba a sequência, mas não o nível.** Perder um prédio
construído em um ano por causa de um mês ruim seria punitivo demais — e a
pessoa abandona o app. Perde-se a sequência e o bônus, não a obra.

### 3.6 Mudanças no modelo de dados

Tudo aditivo — nada do que existe muda:

```ts
// src/lib/finance/village.ts
export interface BuildingProgress {
  level: 1 | 2 | 3 | 4 | 5;
  variant: string;           // qual construção o usuário escolheu
  decorations: string[];     // ciprestes, fonte, estátua…
  streakMonths: number;      // meses seguidos dentro do teto
}

export interface VillageProgress {
  spaceId: string;
  florins: number;
  buildings: Record<CategoryId, BuildingProgress>;
  unlocked: string[];        // variantes e decorações já liberadas
  duomoBuilt: boolean;
  lastSettledMonth: string;  // último mês já contabilizado
}
```

**O fechamento de mês** é a peça nova mais importante: uma função pura
`settleMonth(progress, state, month)` que roda uma vez por mês, credita
florins, atualiza sequências e devolve o novo progresso. Precisa ser
idempotente (`lastSettledMonth` evita creditar duas vezes) e testável sem
Firebase — como o resto do motor.

### 3.7 Interface nova

- **Modo construção**: alterna a cena para permitir tocar num edifício e ver
  as opções — subir nível, trocar variante, adicionar decoração.
- **Barra de florins** no topo, com o que foi ganho no mês.
- **Tela de fechamento**: no dia 1º, um resumo do mês anterior — "você ganhou
  180 florins, o Mercato subiu para o nível 3".
- **Histórico**: percorrer meses anteriores e ver a vila como ela estava.

### 3.8 O que se aproveita da v1

Bastante:

- `computeVillageState` e os estados ok/alerta/estourado — intactos.
- O clima do céu — intacto.
- O conselheiro e os contratos de IA — intactos.
- O painel tradicional — intacto.
- A estrutura da cena (camadas, posicionamento, clique por edifício) — é a
  mesma; muda o desenho dentro de cada função de edifício.

**O que se joga fora:** os desenhos SVG medievais em `village-scene.tsx`
(`Castelo`, `Moinho`, `Taverna`, `Casa`). São ~200 linhas.

### 3.9 Tamanho

| Etapa | Tamanho |
| --- | --- |
| Redesenhar os 8 edifícios em estilo renascentista, 5 níveis cada | **GG** — 40 desenhos SVG |
| Modelo de progressão, florins e fechamento de mês (com testes) | **M** |
| Modo construção e telas novas | **G** |
| Histórico por mês | **M** |

É o maior item do projeto inteiro. **Sugestão: não faça antes de vender o
agendamento.** A Vila é um segundo produto; o agendamento é o que paga a
conta. Se quiser antecipar alguma coisa, comece pelos desenhos — eles são o
que define se a ideia funciona, e dá para validar com três edifícios antes de
desenhar quarenta.

---

