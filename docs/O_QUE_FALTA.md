# O que falta para finalizar

Estado real da plataforma de agendamento e o caminho até vender de verdade.

Última revisão: agosto de 2026.

---

## Como ler este guia

Cada item tem um **tamanho** e um **tipo**:

| Tamanho | Significa |
| --- | --- |
| **P** | Menos de um dia |
| **M** | Dois a quatro dias |
| **G** | Uma a duas semanas |
| **GG** | Mais de duas semanas |

| Tipo | Significa |
| --- | --- |
| 🔴 **Bloqueia venda** | Sem isso não dá para cobrar de um cliente real |
| 🟡 **Bloqueia uso** | O cliente vai sentir falta na primeira semana |
| 🟢 **Melhora** | Deixa melhor, mas ninguém desiste por não ter |

---

## O que já está pronto

Para não refazer o que existe:

- Agendamento ponta a ponta, com motor de horários testado e transação contra
  dupla marcação.
- Landing page do estabelecimento com catálogo, equipe, horários e endereço.
- Checkout de sinal com BR Code Pix real (EMV + CRC16); valor recalculado no
  servidor.
- Painel: agenda dia/semana, CRUD de serviços e equipe, clientes com histórico,
  configurações, agendamento manual com encaixe.
- WhatsApp Cloud API: confirmação, lembrete por cron e webhook com verificação
  de assinatura.
- Multi-tenant com isolamento testado; regras do Firestore aplicadas.
- Modo demonstração completo, sem banco.
- 94 testes unitários, 63 de integração.

---

## Bloco 1 — Bloqueadores para cobrar do primeiro cliente

Quase nada aqui é código. É o que falta para o produto existir comercialmente.

### 1.1 Liquidação real do Pix 🔴 **M**

Hoje o BR Code é gerado de verdade, mas **ninguém confirma o pagamento**: a
reserva é criada quando o cliente clica em "já paguei". Num salão real isso é
um buraco — a pessoa clica sem pagar e o horário fica preso.

O que fazer:

1. Contratar um PSP. Comparar **Mercado Pago**, **Asaas** e **Pagar.me** por:
   taxa do Pix, prazo de repasse, se aceita split (para o dinheiro cair direto
   na conta do salão) e qualidade do webhook.
2. Criar `src/lib/payments/provider.ts` com a interface que o checkout já
   espera: `createCharge(amount, reference)` e `getStatus(reference)`.
3. Trocar a geração local do BR Code pela cobrança do PSP (ele devolve o
   payload e o QR).
4. Criar `/api/webhooks/pagamento` — validar assinatura do PSP, marcar
   `payment.status = 'pago'` e só então confirmar o agendamento.
5. Passar o agendamento a nascer com `status: 'aguardando_pagamento'` e expirar
   sozinho em 15 minutos se o Pix não cair. **Isso muda o motor**: um horário
   aguardando pagamento precisa bloquear a agenda, mas liberar na expiração.
6. Estorno quando o salão cancela.

> Enquanto não houver PSP, venda com o sinal desligado (`depositPercent = 0`).
> O produto funciona inteiro sem ele.

### 1.2 Número e templates aprovados na Meta 🔴 **P** (mas leva dias de espera)

O código está pronto. Falta o processo:

- Conta comercial verificada no Meta Business.
- Número de telefone dedicado (não pode estar no WhatsApp comum).
- Os dois templates aprovados — os textos exatos estão no `README.md`.
- Sair do modo de teste (5 destinatários) para produção.

Aprovação de template costuma sair em horas; verificação de negócio pode levar
dias. **Comece isso antes de precisar.**

### 1.3 Cobrança da assinatura 🔴 **M**

Hoje é manual (Pix + planilha), o que está certo para os dez primeiros. Depois
disso vira trabalho.

Mínimo: campo `plan` já existe em `stores`, e o painel já mostra o aviso quando
está `inativo`. Falta uma tela de administração para você mudar o plano sem
mexer no Firestore na mão, e um lembrete de vencimento.

### 1.4 Projeto Firebase de produção 🔴 **P**

O passo a passo está no `README.md`. Não esqueça de **aplicar as regras**:

```bash
npx firebase-tools deploy --only firestore:rules,storage
```

### 1.5 Domínio e HTTPS 🔴 **P**

O webhook da Meta exige HTTPS válido. `NEXT_PUBLIC_APP_URL` precisa apontar
para o domínio final, senão os links das mensagens saem quebrados.

---

## Bloco 2 — Lacunas que o cliente sente na primeira semana

### 2.1 Cancelar e remarcar pelo link 🟡 **M**

Hoje só o dono cancela, pelo painel. Na prática o cliente manda mensagem
pedindo, e o dono vira secretária de novo — que é exatamente o problema que o
produto promete resolver.

- Gerar um token por agendamento (`cancelToken`, id opaco).
- Rota `/agendamento/[token]`: mostra os dados, botão de cancelar e de remarcar.
- Incluir o link na mensagem de confirmação do WhatsApp.
- Regra de prazo: cancelamento com menos de X horas perde o sinal. O campo de
  prazo entra em `stores`.

**Este é o item de maior impacto da lista.** Sem ele o WhatsApp continua tocando.

### 2.2 Bloqueio de agenda: férias, folga, feriado 🟡 **M**

O motor já aceita uma lista de intervalos ocupados de qualquer origem
(`busy` em `computeAvailableSlots`) — foi desenhado para isso. Falta:

- Coleção `stores/{storeId}/timeOff/{id}` com `{ professionalId | null, from, to, reason }`.
- CRUD no painel (tela de equipe ou um calendário simples).
- Somar esses intervalos ao `busy` em `loadAvailabilityContext`.

É pouco código porque o motor já estava preparado. Sem isso o salão fecha no
feriado e o link continua aceitando marcação.

### 2.3 Relatórios 🟡 **M**

Não existe tela de relatório. O dono quer saber:

- Faturamento por período e por profissional.
- Taxa de no-show (o dado já está gravado).
- Serviços mais vendidos.
- Horários ociosos — onde a agenda está vazia.
- Clientes que sumiram (última visita há mais de 60 dias).

Todos os dados já existem em `appointments`. É agregação e tela.

### 2.4 Avisar o dono quando entra agendamento 🟡 **P**

Hoje o cliente recebe confirmação e o dono não recebe nada — precisa abrir o
painel para descobrir. Basta enviar uma mensagem para o WhatsApp do
estabelecimento no mesmo ponto em que a do cliente sai
(`notifyConfirmation`).

### 2.5 Combo de serviços 🟢 **M**

Marcar "corte + barba" hoje exige dois agendamentos. Precisa de
`serviceIds: string[]` no agendamento, soma das durações e soma dos preços. O
motor aceita qualquer duração, então a mudança é de modelo e de interface.

### 2.6 Recorrência 🟢 **M**

"Toda quinta às 15h" é padrão em salão. Modelo novo (`recurringAppointments`)
e um job que materializa as próximas ocorrências.

### 2.7 Fila de espera 🟢 **M**

Quando não há horário, oferecer "me avise se abrir". Se um cancelamento
liberar, dispara WhatsApp para a fila. Casa bem com o item 2.1.

---

## Bloco 3 — (vago)

A Vila era o bloco 3. **Ela não é deste produto** — é um projeto separado. A
especificação da v2 (Renascença e progressão) foi para
[`A_VILA_MIGRAR.md`](./A_VILA_MIGRAR.md), junto com as instruções de migração.

## Bloco 4 — Segurança e operação

### 4.1 Limite de requisições no link público 🔴 **P**

`/api/public/book` e `/api/public/availability` são abertos e não têm nenhum
limite. Qualquer um pode encher a agenda de um salão com agendamentos falsos, ou
derrubar a cota do Firestore.

Mínimo viável: limite por IP (Upstash Redis ou o rate limit da Vercel), mais um
teto de agendamentos por telefone por dia.

**É o buraco de segurança mais sério que resta.**

### 4.2 LGPD 🔴 **M**

O produto guarda nome, telefone e histórico de pessoas físicas.

- Política de privacidade e termos de uso.
- Consentimento no formulário público.
- Exclusão de dados a pedido do titular.
- Contrato de operador entre você e o estabelecimento — juridicamente ele é o
  controlador, você é o operador.

Não é opcional e não é caro de resolver, mas precisa de um texto jurídico.

### 4.3 Observabilidade 🟡 **P**

Hoje só há `console.error`. Sem isso você descobre que o WhatsApp parou de
enviar quando o cliente reclama. Sentry no plano gratuito resolve.

### 4.4 Backup do Firestore 🟡 **P**

`gcloud firestore export` agendado. Perder a agenda de um salão é perder o
cliente.

### 4.5 Acessibilidade 🟢 **M**

A base está boa (foco visível, `aria-label`, contraste calculado), mas nunca
passou por leitor de tela de verdade.

---

## Bloco 5 — Fase 2: outras verticais

### 5.1 Barbearia 🟢 **P**

Já está pronta e ligada (`available: true` em `verticals.ts`). Falta só vender
para uma e ver o que quebra.

### 5.2 Construtora 🟢 **M**

Modelada e desligada. Ligar é trocar `available: false` para `true`. Depois
disso, o que a vertical realmente precisa e ainda não tem:

- Deslocamento entre visitas: o motor não conta tempo de trânsito, e uma
  vistoria às 9h na zona sul não deixa fazer outra às 10h na zona norte.
- Anexar fotos e laudo ao agendamento.
- Rota do dia para o responsável técnico.

**Não ligue a construtora antes do tempo de deslocamento.** Sem ele a agenda
promete o impossível, e é pior do que não ter o produto.

---

## Ordem sugerida

Se fosse eu, nesta ordem:

**Semana 1 — sair vendendo**
1. Limite de requisições (4.1) — é rápido e é buraco aberto.
2. Firebase de produção, domínio, regras (1.4, 1.5).
3. Começar a verificação do número na Meta (1.2) — a espera corre em paralelo.
4. Vender com sinal desligado.

**Semanas 2 e 3 — o que o primeiro cliente vai pedir**
5. Cancelar e remarcar pelo link (2.1).
6. Bloqueio de agenda (2.2).
7. Avisar o dono de agendamento novo (2.4).
8. LGPD (4.2).

**Mês 2 — fechar o ciclo comercial**
9. Liquidação real do Pix (1.1).
10. Relatórios (2.3).
11. Cobrança da assinatura (1.3).


---

## O que eu não faria

- **Marketplace.** Cada loja com seu link isolado é o que torna a venda simples.
- **App nativo.** O link no navegador não exige instalação — é vantagem, não
  limitação.
- **Bot de conversa no WhatsApp.** O webhook está pronto e registrando, mas
  agendar por chat é muito trabalho para um ganho que a landing page já entrega.
- **Misturar com A Vila.** São produtos separados, com públicos e preços
  próprios. Um não vende o outro.
