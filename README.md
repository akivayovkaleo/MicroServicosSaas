# Agenda — plataforma de agendamento online

Plataforma multi-tenant de agendamento: cada estabelecimento tem uma **landing
page própria**, onde o cliente final escolhe o serviço, vê os horários realmente
livres, paga o sinal e confirma — sem criar conta.

No mesmo repositório vive **A Vila**, o controle financeiro gamificado
([guia completo](./docs/GUIA_VILA.md)).

O motor de agendamento é genérico. A Fase 1 entrega salão de beleza e barbearia
prontos para vender; construtora (visita técnica/vistoria) já está modelada e
entra sem reescrever schema, engine ou rotas.

## Rodar agora, sem configurar nada

```bash
npm install && npm run dev
```

Abra <http://localhost:3000/login> e clique em **Entrar na demonstração**.

Sem Firebase configurado o app entra sozinho em **modo demonstração**: um salão
já em funcionamento, com agenda, clientes e histórico, tudo no `localStorage` do
navegador. Dá para percorrer o produto inteiro — painel, link público, checkout
do sinal e a Vila — sem banco de dados, sem chave de API e sem custo.

Configurar o Firebase troca o backend sem mudar nenhuma tela.

---

## Sumário

1. [O que já funciona](#o-que-já-funciona)
2. [Documentação](#documentação)
3. [Stack](#stack)
4. [Rodando localmente](#rodando-localmente)
4. [Criando o projeto Firebase](#criando-o-projeto-firebase)
5. [Configurando o WhatsApp Cloud API](#configurando-o-whatsapp-cloud-api)
6. [Publicando na Vercel](#publicando-na-vercel)
7. [Lembretes automáticos](#lembretes-automáticos)
8. [Arquitetura](#arquitetura)
9. [Modelo de dados](#modelo-de-dados)
10. [Multi-vertical](#multi-vertical)
11. [Segurança](#segurança)
12. [Testes](#testes)

---

## O que já funciona

**Link público (`/loja/[slug]`)** — uma landing page de venda, não um formulário

- Capa, logo, cor da marca, catálogo com preço e duração, equipe, horários e endereço.
- Escolha de serviço → profissional (ou "qualquer um disponível") → dia → horário → dados.
- Horários calculados a partir da agenda real, do expediente da loja, do horário
  próprio de cada profissional e da duração do serviço.
- Dias sem vaga aparecem desabilitados; a página abre já no primeiro dia com horário livre.
- Duas pessoas tentando o mesmo horário ao mesmo tempo: só uma consegue (transação no Firestore).
- **Checkout de sinal**: BR Code Pix montado de verdade (EMV + CRC16), QR legível
  por app de banco, timer de expiração, copia e cola e cartão fictício. O
  percentual é definido por serviço no painel.
- Confirmação por WhatsApp no ato e arquivo `.ics` para a agenda do celular.
- Sem login, sem app, funciona em qualquer celular.

**Painel (`/admin/[storeId]`)**

- Agenda do dia e da semana em lista, com concluído / não veio / cancelado em um toque.
- Agendamento manual, para quem liga ou aparece — com encaixe fora do expediente quando preciso.
- CRUD de serviços (duração, preço, categoria) e de profissionais (foto, serviços, horário próprio).
- Clientes com histórico de visitas, total gasto, anotações internas e marcação
  de inadimplência.
- Configurações: identidade, logo, capa, cor, fuso, expediente e regras de agendamento.

**A Vila (`/vila`)** — controle financeiro gamificado

- Cada categoria de gasto é uma construção: castelo (moradia), moinho
  (alimentação), taverna (lazer), mina de ouro (metas).
- Estourou o teto, o prédio pega fogo; entre 80% e 100%, entra em obras.
- Alternância em um clique entre a cena e o painel tradicional.
- Espaço individual e espaço do casal, com acerto de contas.
- Conselheiro que lê os números e escreve o diagnóstico em português.

**Notificações**

- Confirmação automática ao agendar.
- Lembrete automático antes do horário, por job agendado.
- Webhook de entrada pronto e registrando mensagens (bot de conversa fica para a próxima fase).

---

## Documentação

| Documento | Assunto |
| --- | --- |
| [`docs/O_QUE_FALTA.md`](./docs/O_QUE_FALTA.md) | **Comece aqui.** O que falta para vender, em ordem, com tamanho de cada item — e a Vila v2 reespecificada |
| [`docs/GUIA_VILA.md`](./docs/GUIA_VILA.md) | Mecânica da Vila, estados, nota de saúde, roteiro de testes e backlog |
| [`docs/DEPLOY.md`](./docs/DEPLOY.md) | Vercel, Docker, TrueNAS, volume persistente e verificação pós-deploy |
| [`docs/COMERCIAL_E_SETUP.md`](./docs/COMERCIAL_E_SETUP.md) | Planos, precificação, playbook de venda e resumo da stack |

## Stack

| Camada | Tecnologia |
| --- | --- |
| Front-end e back-end | Next.js 15 (App Router) — as rotas `/api` são o back-end |
| Banco de dados | Cloud Firestore |
| Autenticação | Firebase Auth (e-mail/senha) |
| Imagens | Firebase Storage |
| Estilo | Tailwind CSS v4 |
| Mensagens | WhatsApp Cloud API (oficial, da Meta) |
| Pagamento | BR Code Pix próprio; liquidação simulada |
| Protótipo | Mocks em `localStorage`, sem servidor |
| Deploy | Vercel ou Docker ([`docs/DEPLOY.md`](./docs/DEPLOY.md)) |

---

## Rodando localmente

Requisitos: **Node.js 20+**. O Firebase é opcional — sem ele o app roda em modo
demonstração.

```bash
git clone <url-do-repositorio>
cd MicroServicosSaas
npm install

npm run dev        # já funciona: modo demonstração

# para o backend real:
cp .env.example .env.local
# preencha conforme o passo a passo abaixo
```

Abra <http://localhost:3000>.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Sobe o build de produção |
| `npm test` | Testes unitários do motor de agendamento, fuso, formatação e WhatsApp |
| `npm run test:e2e` | Testes de integração (precisa dos emuladores, veja [Testes](#testes)) |
| `npm run typecheck` | Verificação de tipos |
| `npm run lint` | ESLint |

O WhatsApp é opcional para desenvolver: sem as variáveis, as mensagens são
escritas no log do servidor e o app segue funcionando normalmente.

### Opcional: rodar sem projeto Firebase, usando os emuladores

```bash
npx firebase-tools emulators:start --only firestore,auth --project demo-agenda
```

No `.env.local`, descomente o bloco de emuladores e use valores fictícios para
as chaves do Firebase. Uma chave privada de serviço qualquer, válida no formato
PEM, é suficiente — os emuladores não verificam a assinatura.

---

## Criando o projeto Firebase

### 1. Criar o projeto

1. Acesse <https://console.firebase.google.com> e clique em **Adicionar projeto**.
2. Dê um nome (ex.: `agenda-saas`) e conclua o assistente.

### 2. Ativar o Firestore

1. Menu lateral → **Criar** → **Firestore Database** → **Criar banco de dados**.
2. Escolha o modo de produção (as regras deste repositório serão aplicadas depois).
3. Selecione a região — para o Brasil, `southamerica-east1`.

### 3. Ativar a autenticação

1. Menu lateral → **Criar** → **Authentication** → **Vamos começar**.
2. Aba **Sign-in method** → **E-mail/senha** → ative e salve.

> Se aparecer *"Login por e-mail e senha não está habilitado"* na tela de
> cadastro, é este passo que faltou.

### 4. Ativar o Storage

1. Menu lateral → **Criar** → **Storage** → **Começar**.
2. Anote o nome do bucket (algo como `seu-projeto.firebasestorage.app`).

### 5. Pegar as chaves do cliente

1. **Configurações do projeto** (engrenagem) → aba **Geral**.
2. Em **Seus aplicativos**, clique no ícone `</>` para registrar um app da Web.
3. Copie o objeto `firebaseConfig` para as variáveis `NEXT_PUBLIC_FIREBASE_*` do `.env.local`.

### 6. Pegar a chave de serviço (servidor)

1. **Configurações do projeto** → aba **Contas de serviço**.
2. **Gerar nova chave privada** → baixa um arquivo JSON.
3. Do JSON, copie para o `.env.local`:
   - `project_id` → `FIREBASE_PROJECT_ID`
   - `client_email` → `FIREBASE_CLIENT_EMAIL`
   - `private_key` → `FIREBASE_PRIVATE_KEY` (entre aspas, mantendo os `\n`)

> Este arquivo dá acesso total ao projeto. Nunca versione o JSON nem o `.env.local`.

### 7. Aplicar as regras de segurança

As regras estão versionadas em `firestore.rules` e `storage.rules`.

```bash
npx firebase-tools login
npx firebase-tools use --add          # selecione o seu projeto
npx firebase-tools deploy --only firestore:rules,storage
```

Ou, sem CLI: copie o conteúdo dos arquivos e cole em
**Firestore → Regras** e **Storage → Regras** no console.

> Índices: o app usa apenas índices automáticos de campo único. Não há nada
> para criar à mão.

---

## Configurando o WhatsApp Cloud API

A API oficial da Meta exige um número comercial verificado e templates
aprovados para iniciar conversa. A confirmação de agendamento é uma mensagem
iniciada pela empresa (o cliente nunca escreveu para você), então **o template
é obrigatório em produção**.

### 1. Criar o app na Meta

1. Acesse <https://developers.facebook.com> e entre com sua conta.
2. **Meus apps** → **Criar app** → tipo **Empresa**.
3. No painel do app, adicione o produto **WhatsApp**.

### 2. Conta comercial e número

1. Em **WhatsApp → Configuração da API**, associe (ou crie) uma conta do WhatsApp Business.
2. Para testes, a Meta fornece um número de teste e permite até 5 destinatários cadastrados.
3. Para produção, clique em **Adicionar número de telefone** e conclua a verificação.
   O número **não pode** estar ativo no app WhatsApp comum.

### 3. Coletar as credenciais

Ainda em **Configuração da API**:

| Campo na Meta | Variável |
| --- | --- |
| Identificação do número de telefone | `WHATSAPP_PHONE_NUMBER_ID` |
| Token de acesso | `WHATSAPP_ACCESS_TOKEN` |

O token temporário dura 24 horas. Para produção, crie um token permanente:
**Configurações do negócio → Usuários do sistema → Adicionar** → papel de
administrador → **Gerar novo token** → permissões `whatsapp_business_messaging`
e `whatsapp_business_management`.

Em **Configurações do app → Básico**, copie a **Chave secreta do app** para
`WHATSAPP_APP_SECRET`.

### 4. Cadastrar os templates

Em **WhatsApp → Manager → Modelos de mensagem → Criar modelo**, categoria
**Utilidade**, idioma **Português (BR)**.

**Modelo 1 — `confirmacao_agendamento`**

```
Olá, {{1}}! Seu agendamento em {{2}} está confirmado.

Serviço: {{3}}
Data: {{4}}
Profissional: {{5}}

Se precisar remarcar ou cancelar, é só responder esta mensagem.
```

A ordem das variáveis é a que o código envia:
`{{1}}` nome do cliente · `{{2}}` nome da loja · `{{3}}` serviço ·
`{{4}}` data e hora · `{{5}}` profissional.

**Modelo 2 — `lembrete_agendamento`**

```
Olá, {{1}}! Passando para lembrar do seu horário em {{2}}.

Serviço: {{3}}
Hoje às {{4}}

Até já!
```

`{{1}}` nome do cliente · `{{2}}` nome da loja · `{{3}}` serviço · `{{4}}` horário.

A aprovação costuma sair em minutos. Depois de aprovados, preencha
`WHATSAPP_TEMPLATE_CONFIRMATION` e `WHATSAPP_TEMPLATE_REMINDER` com os nomes
exatos.

### 5. Assinar o webhook

1. Escolha uma frase secreta e coloque em `WHATSAPP_VERIFY_TOKEN`.
2. Faça o deploy (a Meta exige uma URL pública com HTTPS).
3. Em **WhatsApp → Configuração → Webhooks → Editar**:
   - URL de callback: `https://seu-app.vercel.app/api/whatsapp/webhook`
   - Token de verificação: a mesma frase do passo 1
4. **Verificar e salvar** e, em seguida, **Gerenciar** → assine o campo `messages`.

O webhook hoje valida a assinatura, registra as mensagens recebidas na coleção
`whatsappInbound` e responde `200`. O bot de agendamento por conversa é a
próxima fase e vai ler dessa mesma coleção.

### Sem WhatsApp configurado

O app continua funcionando: cada mensagem é registrada no log do servidor e a
tela de confirmação orienta o cliente a guardar os dados, em vez de afirmar que
enviou algo que não saiu.

---

## Publicando na Vercel

1. Suba o repositório para o GitHub.
2. Em <https://vercel.com>, **Add New → Project** e importe o repositório.
3. Em **Environment Variables**, cole todas as variáveis do `.env.local`.
   - Em `FIREBASE_PRIVATE_KEY`, cole o valor **com aspas**, mantendo os `\n`.
   - Ajuste `NEXT_PUBLIC_APP_URL` para o domínio final.
4. **Deploy**. O Next.js é detectado sozinho, sem configuração extra.

Depois do primeiro deploy, volte à Meta e cadastre a URL do webhook.

---

## Lembretes automáticos

O `vercel.json` já registra o Cron Job:

```json
{ "crons": [{ "path": "/api/cron/reminders", "schedule": "0 * * * *" }] }
```

A rota roda de hora em hora, procura agendamentos que começam dentro da janela
de `REMINDER_LEAD_MINUTES` e ainda não foram lembrados, e dispara a mensagem.

- Defina `CRON_SECRET` na Vercel; ela envia o cabeçalho de autorização sozinha.
- Sem `CRON_SECRET`, a rota responde `401` em produção — nunca fica aberta.
- O campo `reminderSentAt` torna o job idempotente: rodar duas vezes não
  manda a mensagem duas vezes.
- Quem agenda já dentro da janela do lembrete não recebe lembrete: acabou de
  receber a confirmação.

Para testar manualmente:

```bash
curl "https://seu-app.vercel.app/api/cron/reminders?secret=SEU_CRON_SECRET"
```

---

## Arquitetura

```
src/
  app/
    loja/[slug]/          Landing page do estabelecimento + agendamento + checkout
    admin/                Painel autenticado
      onboarding/         Cadastro inicial da loja
      [storeId]/          Agenda, serviços, profissionais, clientes, ajustes
    vila/                 Controle financeiro gamificado
    api/
      public/             Endpoints sem login: loja, disponibilidade, agendar
      admin/              Endpoints do painel (exigem token + dono da loja)
      whatsapp/webhook/   Verificação e recebimento da Meta
      cron/reminders/     Job de lembretes
  components/
    dashboard/            VillageView, TraditionalView e a cena SVG
    ui/                   Primitivas compartilhadas
  lib/
    scheduling/           Motor de horários e fuso — puro, sem dependências
    finance/              Modelo financeiro e saúde da vila — puro
    ai/                   Contratos e conselheiro simulado
    demo/                 Banco em localStorage e dados de exemplo
    server/               Admin SDK, repositório, regras de negócio
    client/               Adaptador de dados do navegador
    payments.ts           Sinal e BR Code Pix — puro
    verticals.ts          Dicionário de termos e campos por vertical
    whatsapp.ts           Cloud API: envio, templates e assinatura do webhook
```

**Um adaptador decide a origem dos dados.** `src/lib/client/data.ts` é o único
lugar que sabe se a informação vem do `localStorage` ou das rotas `/api`.
Nenhuma tela sabe qual dos dois está ativo — foi o que permitiu adicionar o modo
demonstração sem reescrever componente nenhum.

**Todo acesso a dados passa pelas rotas `/api`**, que usam o Admin SDK depois de
verificar o dono da loja. O navegador só fala com o Firebase para autenticar.
Três consequências:

1. O isolamento entre lojas vive em um lugar só (`requireStoreOwner`), não
   espalhado entre regras e consultas do cliente.
2. A página pública nunca segura uma conexão com o Firestore — ela recebe
   apenas os campos públicos da loja.
3. Regras de negócio que uma regra de segurança não consegue expressar — "este
   horário está livre?" — rodam no lugar certo, dentro de uma transação.

### O motor de agendamento

`lib/scheduling/availability.ts` é composto de funções puras sobre dados
simples: sem Firebase, sem I/O, sem regra específica de vertical. Um horário só
é oferecido quando o serviço inteiro cabe dentro de uma janela de trabalho, não
encosta em nada já marcado e começa com a antecedência mínima. É o mesmo código
que atende o link público, o agendamento manual do painel e a validação final
no servidor — os três não têm como discordar.

O horário de parede é a fonte da verdade: a loja guarda `date` (`AAAA-MM-DD`) e
`startTime` (`HH:mm`) no seu próprio fuso, e o instante absoluto é derivado
daí. Uma loja que abre às 09:00 continua abrindo às 09:00 depois de uma mudança
de horário de verão.

### Dupla marcação

A verificação de conflito e a gravação acontecem dentro da mesma transação do
Firestore. Se dois clientes tocarem no mesmo 14:00 no mesmo instante, o
perdedor é reexecutado pelo Firestore, enxerga o agendamento novo e recebe
"esse horário acabou de ser preenchido". Há teste automatizado disparando seis
tentativas simultâneas: exatamente uma passa.

---

## Modelo de dados

Tudo abaixo de `stores/{storeId}` — não existe consulta no produto capaz de
atravessar lojas, porque não existe coleção que não seja subcoleção.

```
stores/{storeId}
  name, slug, vertical, logoUrl, coverPhotoUrl, primaryColor
  address, phone, whatsapp, timezone
  businessHours: { seg: [{ start, end }], ter: [...], ... }
  minLeadTimeMinutes, bookingHorizonDays, slotIntervalMinutes
  createdAt, ownerUid, plan (trial | ativo | inativo)

stores/{storeId}/services/{serviceId}
  name, description, durationMinutes, price, category, active, order

stores/{storeId}/professionals/{proId}
  name, photoUrl, active, serviceIds[], workingHours (ou null), order

stores/{storeId}/customers/{customerId}
  name, phone, phoneDigits, email, notes, createdAt, lastVisit

stores/{storeId}/appointments/{appointmentId}
  customerId, serviceId, professionalId
  customerName, customerPhone, serviceName, professionalName, servicePrice
  date, startTime, endTime, startAt
  status (agendado | confirmado | concluido | cancelado | no_show)
  notes, extraFields, createdAt, source (painel | link_publico)
  confirmationSentAt, reminderSentAt

slugs/{slug}                    -> { storeId, ownerUid }
whatsappInbound/{messageId}     mensagens recebidas pelo webhook
```

Duas decisões que valem explicação:

**`slugs/{slug}`** existe porque o Firestore não tem restrição de unicidade. O
slug vira o id de um documento, e o `create` do segundo dono que tentar o mesmo
link falha. É o que garante que dois estabelecimentos nunca compartilhem uma URL.

**Campos desnormalizados no agendamento** (`serviceName`, `servicePrice`,
`professionalName`): a agenda do dia renderiza sem leituras extras, e o
histórico continua correto depois que um serviço muda de preço ou some.

---

## Multi-vertical

Nenhum texto de interface está no código. Tudo vem de `lib/verticals.ts`:

```ts
salao:       serviço · profissional · "Com quem você quer ser atendido?"
barbearia:   serviço · barbeiro    · "Com qual barbeiro?"
construtora: tipo de visita · responsável técnico · "Qual responsável técnico?"
```

Cada vertical declara também os campos extras que o agendamento pede. A
construtora pede endereço da obra e informações de acesso, guardados
genericamente em `appointment.extraFields` e renderizados pelo mesmo formulário
— sem `if` de vertical em lugar nenhum.

Por isso a construtora já está modelada e desligada (`available: false`).
Ligá-la é trocar uma linha: o schema, o motor de agendamento e as rotas não
mudam. Um "tipo de visita" é um serviço com duração; um "responsável técnico" é
um profissional com agenda.

---

## Segurança

- **Isolamento entre lojas.** Toda rota do painel passa por `requireStoreOwner`,
  que confere o token e o `ownerUid` antes de qualquer leitura ou escrita.
  Coberto por teste: outro dono recebe `403`.
- **Página pública.** Recebe apenas a projeção pública da loja. `ownerUid`,
  `plan`, clientes e agendamentos nunca saem para o navegador.
- **Escrita direta do cliente é negada.** Criar agendamento exige checagem de
  conflito, que uma regra de segurança não consegue fazer — por isso passa
  obrigatoriamente pelo servidor.
- **Regras do Firestore** (`firestore.rules`) são a segunda barreira: leitura
  só do dono, escrita fechada, e qualquer coleção não prevista bloqueada.
- **Upload de imagem** passa pelo servidor porque as regras do Storage não
  conseguem ler o Firestore e, portanto, não têm como saber quem é dono de qual
  loja.
- **Webhook do WhatsApp** valida o `X-Hub-Signature-256` de cada requisição.
- **Job de lembretes** exige `CRON_SECRET` em produção.
- **Validação de entrada** com Zod em toda rota; o navegador nunca é
  autoridade sobre horário, preço ou duração.

---

## Testes

### Unitários — `npm test`

94 testes cobrem o que quebra em silêncio: aritmética de horários, conversão de
fuso com horário de verão, encaixe do serviço dentro do expediente, intervalo de
almoço, antecedência mínima, cálculo do sinal, integridade do BR Code do Pix
(CRC16 contra o vetor canônico), saúde financeira da Vila, assinatura do webhook
e leitura do payload da Meta.

O motor não depende de Firebase, então roda em milissegundos e sem credenciais.

### Integração — `npm run test:e2e`

63 verificações contra o produto de verdade: HTTP, Firestore, autenticação e
transações. É onde se comprova o que os unitários não alcançam — uma loja não
enxerga a outra, e seis tentativas simultâneas no mesmo horário resultam em
exatamente um agendamento.

Precisa de três terminais:

```bash
# 1 — emuladores
npx firebase-tools emulators:start --only firestore,auth --project demo-agenda

# 2 — aplicação (com o bloco 6 do .env.example descomentado)
npm run dev -- -p 3100

# 3 — testes
npm run test:e2e
```

Nada toca um projeto Firebase real. O que é verificado:

| Área | Verificações |
| --- | --- |
| Autenticação | rota protegida sem token, token válido, slug duplicado |
| Multi-tenant | outro dono recebe `403` na loja e na agenda |
| Página pública | nunca expõe `ownerUid`, `plan` ou dados de clientes |
| Disponibilidade | grade de horários, expediente, horário próprio, dia fechado, serviço que não cabe |
| Agendamento | criação, fim calculado pela duração, horário sai da grade, conflito recusado |
| Concorrência | 6 tentativas simultâneas no mesmo horário → 1 agendamento |
| Painel | status, clientes sem duplicar por telefone, cancelamento libera horário |
| Exclusão | serviço com agenda futura é desativado, não excluído |
| Encaixe manual | fura o expediente, mas nunca sobrepõe outro agendamento |
| Sinal | valor recalculado no servidor — um valor forjado no navegador é ignorado |
