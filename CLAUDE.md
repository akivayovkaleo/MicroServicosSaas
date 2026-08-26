# CLAUDE.md

## Este repositório é UM produto só: a plataforma de agendamento

**Agenda** — SaaS multi-tenant de agendamento para salões, barbearias e
prestadores de serviço. Cada estabelecimento tem uma landing page própria em
`/loja/[slug]`, onde o cliente final marca horário e paga o sinal.

## ⚠ A Vila é OUTRO PROJETO

**A Vila** (controle financeiro gamificado) **não faz parte deste produto.** É
um projeto separado, que o dono já mantém por conta própria.

O código dela foi escrito neste repositório por engano, numa sessão anterior.
Está isolado e marcado para migração:

```
src/app/vila/            ← pertence a A Vila
src/lib/finance/         ← pertence a A Vila
src/lib/ai/              ← pertence a A Vila
src/components/dashboard/← pertence a A Vila
docs/GUIA_VILA.md        ← pertence a A Vila
docs/A_VILA_MIGRAR.md    ← como levar para lá
```

**Regras:**

1. **Não misture os dois.** Nada do agendamento pode importar de `finance/`,
   `ai/`, `dashboard/` ou `app/vila/`. Hoje essa dependência é zero — mantenha
   assim.
2. **Não promova um dentro do outro.** A home do agendamento não anuncia a
   Vila, o README não fala dela, e vice-versa.
3. **Ao planejar ou documentar, trate como produtos distintos** — públicos,
   preços e roteiros separados.

Se for pedido para remover a Vila daqui, as pastas acima saem inteiras: o
agendamento continua compilando e os testes passam, exceto os de
`src/lib/finance/` e `src/lib/ai/`, que saem junto.

## Comandos

```bash
npm run dev          # modo demonstração, sem configurar nada
npm run build        # build de produção (saída standalone)
npm test             # testes unitários
npm run test:e2e     # integração (precisa dos emuladores do Firebase)
npm run typecheck
npm run lint
```

## Convenções

- **O motor de horários (`src/lib/scheduling/`) é puro** — sem Firebase, sem
  I/O. É o mesmo módulo no modo demonstração e em produção; é isso que garante
  que os dois nunca discordem sobre qual horário está livre. Mantenha assim.
- **`src/lib/client/data.ts` é o único lugar que sabe** se os dados vêm do
  `localStorage` (modo demonstração) ou das rotas `/api` (produção). Telas nunca
  decidem isso.
- **Valor de dinheiro nunca vem do navegador.** O sinal é sempre recalculado no
  servidor a partir do preço e do percentual guardados.
- **Nomes de domínio são genéricos** (`service`, `professional`), nunca
  específicos de vertical. Texto de interface vem de `src/lib/verticals.ts`.
- Interface e documentação em português do Brasil.
