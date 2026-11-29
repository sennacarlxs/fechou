# Fechou

App web de finanças pessoais para o dono e o irmão (membro): toda compra do irmão no cartão fica identificada como dele, para saber quanto ele deve.

**Stack:** React + TypeScript + Vite (SPA), React Router, TanStack Query, Tailwind, Recharts · API em funções serverless da Vercel (`/api`) · Postgres no Neon + Drizzle ORM · Zod compartilhado entre front e back (`/shared`).

## Estrutura

```
api/[...path].ts     função única que roteia toda a API (/api/*)
api/_lib/            schema Drizzle, auth, regras de negócio e rotas
shared/              schemas Zod, tipos e helpers de mês usados por front e back
src/                 front-end React
scripts/             migrate, seed e create-user
drizzle/             migração SQL gerada
```

Toda permissão é aplicada na API: o `member` é sempre filtrado pelo próprio `user_id` no servidor (ignora `userId` na URL/corpo), e rotas de dono (projeção, assinaturas, admin, devolução) respondem 403. Os guards do React Router são só UX.

## Deploy passo a passo (Vercel + Neon)

1. **Suba o código** para um repositório no GitHub (`.env*` já está no `.gitignore`).
2. **Importe o projeto na Vercel** (New Project → selecione o repositório). O preset Vite é detectado; o `vercel.json` já define build, rewrites da SPA e o cron.
3. **Crie o banco Neon pela Vercel:** no projeto, aba **Storage → Create Database → Neon** (Marketplace). Conecte ao projeto para todos os ambientes; a Vercel cria a variável `DATABASE_URL` sozinha.
4. **Configure as demais variáveis** em *Settings → Environment Variables* (veja `.env.example`):

   | Variável | Para quê |
   |---|---|
   | `SESSION_SECRET` | assinar o cookie de sessão (≥ 32 caracteres; gere com `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`) |
   | `CRON_SECRET` | a Vercel envia como `Authorization: Bearer …` ao cron |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | usuário dono criado pelo seed |
   | `BROTHER_EMAIL`, `BROTHER_TEMP_PASSWORD`, `BROTHER_NAME` | usuário membro criado pelo seed (senha temporária) |

5. **Rode a migração e o seed** a partir da sua máquina, puxando as variáveis do projeto:

   ```bash
   npm install
   npm i -g vercel          # se ainda não tiver
   vercel login
   vercel link              # vincule a pasta ao projeto da Vercel
   vercel env pull .env.local
   npm run db:migrate       # cria as tabelas
   npm run seed             # usuários, categorias, cartão e dados de nov/2026
   ```

   O seed confere os totais e só termina com sucesso se **nov/2026 = R$ 2.049,82** e **dez/2026 = R$ 1.628,80**. Para refazer os dados: `npm run seed -- --reset`.
6. **Faça o deploy** (push no GitHub, ou `vercel --prod`). Depois do primeiro deploy, confirme em *Settings → Cron Jobs* que `/api/cron/recurring` aparece (roda todo dia 1 às 08:00 UTC).
7. Entre com o e-mail/senha do dono e **peça ao irmão para trocar a senha temporária** (Admin → Usuários → Redefinir senha, ou `npm run create-user`).

### Criar outros usuários

```bash
npm run create-user -- --name "Fulano" --email fulano@exemplo.com --password "senha-forte-123" --role member
```

Ou pela tela **Admin → Usuários**. Não existe cadastro público.

## Rodando localmente

```bash
npm install
cp .env.example .env.local     # preencha (ou use: vercel env pull .env.local)
npm run db:migrate && npm run seed
vercel dev                     # sobe o front e o /api juntos (http://localhost:3000)
```

Use um banco Neon de desenvolvimento (uma *branch* do Neon serve bem) em vez do de produção.

Outros comandos: `npm run typecheck` · `npm run build` · `npm run db:generate` (gera nova migração após mudar `api/_lib/schema.ts`).

Para disparar o cron manualmente:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://SEU-APP.vercel.app/api/cron/recurring"
```

É idempotente: rodar duas vezes no mesmo mês não duplica cobranças.

## Regras de negócio (resumo)

- Cada cobrança mensal é uma linha em `transactions`. Um plano parcelado gera **todas** as parcelas de uma vez, herdando o `user_id`; `first_month = mês da parcela atual − (atual − 1)`. Parcelas de meses anteriores ao mês corrente já nascem como pagas.
- Item recorrente gera a cobrança do mês atual ao ser criado; o cron (dia 1) gera as dos meses seguintes. Índices únicos parciais garantem que nada duplica.
- A **Projeção** usa as cobranças reais e, para meses cujas recorrentes ainda não foram geradas, projeta a partir das assinaturas ativas.
- "Meu irmão deve este mês" soma as compras de membros com `reimbursed = false` no mês; o botão marca todas como devolvidas.
- Fuso usado para definir o "mês atual": America/Sao_Paulo.

## Decisões e pontos de atenção

- **Categorias do seed** foram escolhidas por mim (Roupas e calçados, Eletrônicos, Lazer, Viagem, Assinaturas, Seguros, Telefonia, Mercado, Compras online, Transporte, Taxas) e há um cartão padrão "Cartão de crédito". Ajuste em Admin.
- Uma única função serverless (`api/[...path].ts`) atende toda a API, o que evita o limite de funções do plano Hobby.
- Senhas usam `bcryptjs` (JS puro, sem binário nativo, funciona bem em serverless).
- O member só pode cadastrar compras (avulsas/parceladas) e marcar as próprias como pagas; excluir ou corrigir lançamentos é com o dono.
