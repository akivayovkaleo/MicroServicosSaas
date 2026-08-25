# Deploy

Três caminhos: Vercel (o padrão), Docker em servidor caseiro (TrueNAS, Unraid,
Synology, VPS) e execução local.

---

## Antes de tudo: os dois modos

O app roda de duas formas, e isso muda o que precisa ser configurado.

**Modo demonstração** — liga sozinho quando as variáveis `NEXT_PUBLIC_FIREBASE_*`
estão vazias. Todos os dados ficam no `localStorage` do navegador de quem
acessa. Não há banco, não há servidor de dados, não há custo. Serve para
demonstrar o produto e para desenvolver.

**Modo produção** — com Firebase configurado. Os dados vão para o Firestore, a
autenticação é real e as mensagens saem pela API do WhatsApp.

Nos dois casos o build e o deploy são idênticos. A diferença está apenas nas
variáveis de ambiente.

---

## Vercel

O caminho mais curto, e o único em que os lembretes automáticos funcionam sem
configuração extra.

1. Suba o repositório para o GitHub.
2. Em <https://vercel.com>, **Add New → Project** e importe o repositório.
3. Em **Environment Variables**, cole as variáveis do `.env.example` que você
   for usar.
   - `FIREBASE_PRIVATE_KEY` vai **entre aspas**, mantendo os `\n`.
   - `NEXT_PUBLIC_APP_URL` recebe o domínio final.
4. **Deploy**. O Next.js é detectado sozinho.

O `vercel.json` já registra o cron de lembretes (`0 * * * *`). Defina
`CRON_SECRET` e a Vercel envia o cabeçalho de autorização sozinha.

> Deixando as variáveis do Firebase em branco, o deploy sobe em modo
> demonstração — útil para mandar um link de vitrine a um cliente.

---

## Docker

`Dockerfile` e `docker-compose.yml` estão na raiz. A imagem usa a saída
`standalone` do Next.js em três estágios, roda como usuário sem privilégios e
tem `HEALTHCHECK`.

```bash
cp .env.example .env      # preencha o que for usar
docker compose up -d --build
```

O app sobe em <http://localhost:3000>. Para trocar a porta:

```bash
PORT=8080 docker compose up -d
```

### Atenção: variáveis `NEXT_PUBLIC_*` são de build, não de execução

Elas são embutidas no bundle JavaScript durante `npm run build`. Colocá-las em
`environment` no compose **não funciona** — o navegador nunca as verá.

Por isso o `docker-compose.yml` as declara em `build.args`. Ao trocar qualquer
`NEXT_PUBLIC_*`, é preciso reconstruir:

```bash
docker compose up -d --build
```

As variáveis de servidor (`FIREBASE_PRIVATE_KEY`, `WHATSAPP_*`, `CRON_SECRET`)
são lidas em tempo de execução e ficam em `environment` — mudar essas só exige
reiniciar o container.

### Variáveis de ambiente do container

| Variável | Onde | Para quê |
| --- | --- | --- |
| `PORT` | execução | Porta publicada no host (padrão 3000) |
| `NEXT_PUBLIC_DEMO_MODE` | build | `true` força o modo demonstração mesmo com Firebase configurado |
| `NEXT_PUBLIC_DISABLE_SIGNUP` | build | `true` fecha o cadastro público — instalação de uso pessoal |
| `FIREBASE_*` | execução | Credenciais do Admin SDK |
| `WHATSAPP_*` | execução | API oficial da Meta |
| `CRON_SECRET` | execução | Protege `/api/cron/reminders` |

> Não existe `AUTH_SECRET` neste projeto. A autenticação é do Firebase Auth (ou
> a sessão simulada, no modo demonstração), e nenhuma das duas usa um segredo
> de sessão próprio. Se um dia entrar autenticação por sessão no servidor, é
> aqui que a variável apareceria.

### TrueNAS SCALE

Duas formas.

**Custom App (recomendado)**

1. Construa e publique a imagem, ou use o `docker compose` direto pela shell.
2. **Apps → Discover Apps → Custom App**.
3. Imagem: `agenda-saas:latest`.
4. Porta do container `3000` → porta do host à sua escolha.
5. Em **Storage**, monte um dataset em `/app/data` (veja abaixo).
6. Em **Environment Variables**, as variáveis de execução da tabela acima.

**Compose pela shell**

```bash
cd /mnt/tank/apps/agenda
git clone <url-do-repositorio> .
cp .env.example .env
nano .env
docker compose up -d --build
```

### O volume persistente

O `docker-compose.yml` monta um volume em `/app/data`, e o `Dockerfile` cria o
diretório com as permissões certas.

**Hoje esse volume fica vazio.** É importante ser direto sobre isso: a
aplicação não grava nada no disco do servidor. No modo produção os dados vivem
no Firestore; no modo demonstração, no navegador de cada visitante. Não há
`prisma/dev.db` nem SQLite neste projeto.

O ponto de montagem existe para que adicionar persistência local depois não
exija recriar o container nem remontar o storage no TrueNAS. Para trocar o
volume nomeado por um dataset:

```yaml
volumes:
  - /mnt/tank/apps/agenda/data:/app/data
```

**Se um dia entrar um banco local**, o caminho é este:

1. `npm i prisma @prisma/client` e `npx prisma init --datasource-provider sqlite`.
2. No `.env`: `DATABASE_URL="file:/app/data/dev.db"` — dentro do volume, que é
   o que impede o banco de sumir a cada `docker compose up --build`.
3. Modelar o schema espelhando `src/lib/types.ts`.
4. Implementar um adaptador ao lado dos que já existem em
   `src/lib/client/data.ts`, que hoje escolhe entre localStorage e as rotas
   `/api`. Passaria a escolher entre três.

O trabalho está isolado nesse arquivo justamente porque a decisão de onde
guardar os dados já estava prevista.

### Backup

- **Produção**: os dados estão no Firestore. Use o export do próprio Firebase
  (`gcloud firestore export`) ou o agendamento de backup do console.
- **Demonstração**: os dados estão no navegador. Não há backup — e não deve
  haver: são dados descartáveis, e o botão *Restaurar dados de exemplo* repõe
  tudo.

### Proxy reverso e HTTPS

O webhook do WhatsApp exige HTTPS com certificado válido. Atrás de um proxy
(Traefik, Nginx Proxy Manager, Caddy), aponte para a porta 3000 do container e
defina `NEXT_PUBLIC_APP_URL` com o domínio público — é ele que entra nos links
enviados por mensagem.

Exemplo de Caddy:

```
agenda.seudominio.com {
    reverse_proxy agenda-saas:3000
}
```

### Lembretes fora da Vercel

Não há cron dentro do container. Chame a rota por fora, de hora em hora:

```cron
0 * * * * curl -fsS "https://agenda.seudominio.com/api/cron/reminders" \
  -H "Authorization: Bearer $CRON_SECRET" > /dev/null
```

No TrueNAS: **System → Advanced → Cron Jobs**.

---

## Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Sem preencher nada, o app sobe em modo demonstração em
<http://localhost:3000>. Entre em `/login` e clique em **Entrar na
demonstração**.

Para desenvolver contra um backend real sem tocar em um projeto Firebase de
produção, use os emuladores:

```bash
npx firebase-tools emulators:start --only firestore,auth --project demo-agenda
```

e descomente o bloco 6 do `.env.example`.

---

## Verificação pós-deploy

```bash
# a aplicação responde
curl -I https://seu-dominio/

# o link público de uma loja carrega
curl -s https://seu-dominio/loja/<slug> | grep -o '<title>[^<]*</title>'

# o webhook responde ao desafio da Meta
curl "https://seu-dominio/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=SEU_TOKEN&hub.challenge=123"
# deve devolver: 123

# o cron responde (e recusa sem o segredo)
curl -I "https://seu-dominio/api/cron/reminders"   # 401
curl -s "https://seu-dominio/api/cron/reminders?secret=SEU_CRON_SECRET"
```

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| App sobe em demonstração sem querer | `NEXT_PUBLIC_FIREBASE_*` não chegou ao build — no Docker, precisa estar em `build.args` |
| "Credenciais do Firebase Admin ausentes" | `FIREBASE_PRIVATE_KEY` sem aspas ou com os `\n` já convertidos |
| Cadastro bloqueado | `NEXT_PUBLIC_DISABLE_SIGNUP=true` |
| Webhook da Meta não verifica | URL sem HTTPS válido, ou `WHATSAPP_VERIFY_TOKEN` diferente do que foi digitado no painel da Meta |
| Lembretes não saem | `CRON_SECRET` ausente, ou nenhum cron chamando a rota fora da Vercel |
