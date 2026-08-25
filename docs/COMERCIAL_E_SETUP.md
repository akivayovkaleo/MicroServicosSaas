# Comercial e setup

Planos, precificação, como vender os primeiros clientes e o resumo técnico do
projeto.

---

## O que se está vendendo

Não é "um sistema de agendamento". É **menos falta e menos WhatsApp**.

O argumento que fecha venda em salão e barbearia, nesta ordem:

1. **O cliente marca sozinho, a qualquer hora.** Você não para o corte para
   responder mensagem, e não perde a marcação de quem escreveu às 23h.
2. **O sinal derruba o no-show.** Quem pagou R$ 27 para reservar aparece. Quem
   não pagou nada some — e é justamente isso que hoje custa a cadeira vazia.
3. **Um link na bio do Instagram.** `seusite.com/loja/nome-do-salao` é a coisa
   que vai no perfil, no cartão e no grupo do bairro.

O sinal é o diferencial. Cadastro de agenda tem em todo lugar; cobrar
antecipado sem exigir que o cliente instale nada, não.

---

## Planos

| Plano | Preço | O que inclui | Para quem |
| --- | --- | --- | --- |
| **Degustação** | R$ 0 por 14 dias | Painel completo, link público, notificações simuladas | Quem ainda não acredita que funciona |
| **Essencial** | R$ 79/mês | 1 estabelecimento, profissionais ilimitados, agenda, clientes, confirmação no painel e por e-mail | Barbearia e salão de uma cadeira ou de bairro |
| **Pro** | R$ 129 a R$ 149/mês | Tudo do Essencial + confirmação e lembrete automáticos por WhatsApp (API oficial da Meta) + suporte prioritário | Quem tem fluxo alto e sente a falta na agenda |

### Por que o Pro custa mais

Porque o WhatsApp custa. A API da Meta cobra por conversa iniciada pela
empresa, e cada confirmação e cada lembrete é uma dessas. A diferença entre os
planos não é margem: é repasse de custo variável mais o trabalho de manter o
número verificado e os templates aprovados.

Vale dizer isso ao cliente. "O lembrete é o que faz a pessoa aparecer, e ele
tem um custo por mensagem" é um argumento melhor do que uma tabela de recursos.

### Cobrança do sinal

Configurável por serviço, no painel (**Serviços → Sinal para reservar**):

| Percentual | Quando usar |
| --- | --- |
| Sem sinal | Serviço rápido e barato — corte simples, manicure |
| 20% a 30% | Padrão. Suficiente para doer o bastante e não espantar |
| 50% | Serviço longo, que trava a agenda por horas |
| 100% | Cliente marcado como inadimplente, ou pacote fechado |

A regra é do estabelecimento, não da plataforma: o dinheiro do sinal é do
salão. O produto não fica com percentual sobre transação — a receita é a
assinatura. Isso simplifica a conversa e evita a comparação com marketplace.

> **Estado atual:** o checkout está implementado ponta a ponta com o BR Code do
> Pix montado de verdade (campos EMV e CRC16 corretos, QR legível por app de
> banco). O que está simulado é a liquidação: não há PSP contratado, e a
> confirmação acontece quando o cliente declara que pagou. Ligar de fato é
> contratar um provedor (Mercado Pago, Asaas, Pagar.me) e trocar a confirmação
> manual pelo webhook dele. A tela não muda.

### Fora do escopo por decisão

- Assinatura automatizada (cobrança do plano é manual no início — Pix ou
  boleto, controle em planilha).
- Marketplace: cada loja tem seu link isolado. O cliente final nunca navega
  entre estabelecimentos.
- App nativo. Web responsivo resolve, e não exige instalação.

---

## Playbook "White Glove" — os 10 primeiros

Os dez primeiros clientes não se conquistam com anúncio. Se conquistam
presencialmente, e o objetivo deles não é receita: é descobrir o que falta no
produto.

### Antes de sair

- Tenha **duas lojas de demonstração** prontas no celular: um salão e uma
  barbearia. O modo demonstração funciona sem internet do estabelecimento.
- Saiba de cor o caminho: link → serviço → horário → dados → Pix → confirmado.
  Tem que sair em menos de dois minutos.

### Na conversa

1. **Comece pela dor, não pelo produto.** "Quanto você perde por mês com gente
   que marca e não aparece?" Deixe a pessoa responder. O número que ela disser
   é o seu preço-âncora.
2. **Mostre no celular dela, não no seu.** Abra o link de demonstração no
   aparelho do dono e peça que ele agende. A ficha cai quando ele mesmo faz.
3. **Cadastre o salão ali, na frente dele.** Nome, horário, três serviços, dois
   profissionais. Leva dez minutos e sai com o link real funcionando.
4. **Mande o link para o WhatsApp dele na hora.** Ele precisa sair da conversa
   com a coisa no bolso, não com uma promessa.
5. **Combine o retorno.** "Volto em duas semanas ver quantos agendamentos
   entraram." Isso transforma o teste em compromisso.

### A oferta

- **14 a 30 dias sem risco**, sem cartão, sem contrato.
- **Cadastro feito por você.** É o maior atrito para quem tem 45 anos e nunca
  configurou um sistema — e é o que você faz de graça.
- **Preço travado por 12 meses** para quem entrar nos dez primeiros. Vale a
  troca por depoimento e indicação.

### O que perguntar no retorno

- Quantos agendamentos entraram pelo link?
- Alguém ligou mesmo assim? Por quê?
- Algum cliente reclamou do sinal?
- O que você tentou fazer e não achou?

A última é a mais importante. É ela que define o próximo mês de
desenvolvimento.

### Metas realistas

| Marco | Prazo | Sinal de que está funcionando |
| --- | --- | --- |
| 3 salões usando de verdade | 30 dias | Agendamento entrando pelo link sem você lembrar |
| 10 clientes pagantes | 90 dias | Alguém indicou você sem ser pedido |
| Primeira renovação | 60 dias após a venda | O cliente reclama quando o sistema cai |

Dez clientes no Essencial são R$ 790/mês. Não é o objetivo — o objetivo é
descobrir se o produto se sustenta antes de gastar com anúncio.

---

## Resumo da stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 15 (App Router) — as rotas `/api` são o backend |
| Linguagem | TypeScript, modo estrito |
| Estilo | Tailwind CSS v4 |
| Banco (produção) | Cloud Firestore |
| Autenticação | Firebase Auth (e-mail/senha) |
| Imagens | Firebase Storage |
| Mensagens | WhatsApp Cloud API (Meta) |
| Pagamento | BR Code Pix próprio; liquidação simulada |
| Protótipo | Mocks em `localStorage`, sem servidor |
| Ícones | SVG inline, sem pacote de ícones |
| Testes | Vitest (unitários) + suíte de integração própria |
| Deploy | Vercel ou Docker |

### Como o protótipo e a produção convivem

O mesmo código serve aos dois. `src/lib/client/data.ts` é o único lugar que
sabe da diferença: cada função tem um caminho para o `localStorage` e outro
para as rotas `/api`. Nenhuma tela sabe qual está ativo.

O motor de horários (`src/lib/scheduling/`) é puro — sem Firebase, sem I/O — e
é **literalmente o mesmo módulo** nos dois modos. É isso que garante que a
demonstração e a produção nunca discordem sobre qual horário está livre.

### Estrutura

```
src/
  app/
    loja/[slug]/        Landing page do estabelecimento + agendamento + checkout
    admin/              Painel autenticado
    vila/               Controle financeiro gamificado
    api/                Rotas de servidor (modo produção)
  components/
    dashboard/          VillageView, TraditionalView, cena SVG
    ui/                 Primitivas compartilhadas
  lib/
    scheduling/         Motor de horários e fuso — puro
    finance/            Modelo financeiro e saúde da vila — puro
    ai/                 Contratos e conselheiro simulado
    demo/               Banco em localStorage e dados de exemplo
    server/             Admin SDK, repositório, regras de negócio
    client/             Adaptador de dados do navegador
    payments.ts         Sinal e BR Code Pix — puro
    whatsapp.ts         Cloud API oficial
```

---

## Instalação e execução

```bash
npm install        # instala as dependências
npm run dev        # ambiente de desenvolvimento
npm run build      # compilação de produção
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em <http://localhost:3000> |
| `npm run build` | Build de produção (saída `standalone`, pronta para Docker) |
| `npm start` | Sobe o build de produção |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes de integração (precisa dos emuladores) |
| `npm run typecheck` | Verificação de tipos |
| `npm run lint` | ESLint |

Sem nenhuma variável de ambiente, o app sobe em modo demonstração e funciona
inteiro. Para o backend real, veja o `README.md`; para publicar,
[`DEPLOY.md`](./DEPLOY.md); para a Vila, [`GUIA_VILA.md`](./GUIA_VILA.md).

---

## Cálculo de custo por cliente

Para não vender no prejuízo no plano Pro.

| Item | Custo estimado |
| --- | --- |
| Conversa de utilidade no WhatsApp (Meta) | ~R$ 0,04 a R$ 0,08 cada |
| Confirmação + lembrete por agendamento | 2 conversas |
| Salão com 200 agendamentos/mês | 400 conversas ≈ R$ 16 a R$ 32 |
| Firebase (Firestore + Auth + Storage) | Praticamente zero nessa escala |
| Vercel | Plano gratuito atende os primeiros clientes |

Com o Pro a R$ 129, sobra folga confortável mesmo num salão movimentado.
Verifique os preços atuais da Meta antes de fechar contrato — a tabela muda por
país e por categoria de mensagem.

> Confira também os limites do plano gratuito da Vercel e do Firebase antes de
> passar de uns poucos clientes. Os números acima são estimativa de ordem de
> grandeza, não cotação.
