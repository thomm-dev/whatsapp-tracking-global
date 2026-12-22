# WhatsApp Tracking Global

Dashboard único para **SendPulse** (receptivo de WhatsApp) e **Meta Ads** (campanhas que trazem leads para o WhatsApp).

- Next.js 16 (App Router) + React 19
- Tailwind CSS 4
- Lucide React
- Sem banco de dados: apenas consultas às APIs
- Pronto para Vercel

## Como funciona

1. O dashboard consulta `/bots` na SendPulse para listar os números de WhatsApp e seu status.
2. Para cada número, consulta `/flows` e `/chats`.
3. Os leads são ligados a cada fluxo pela variável `funil` do contato (configurável em `SENDPULSE_FLOW_FIELD`). Tags com o mesmo nome também são aceitas.
4. Ao clicar em um fluxo, a sidebar traz os leads entrados nele.
5. Ao clicar em um lead, uma sidebar traz conversa, tags, campanhas do Meta e os trackings.
6. O dashboard mostra: **números ativos**, **fluxos ativos**, **gasto do Meta Ads**, **ROI**, KPIs de funil (FUP→Ligação→Reunião→Venda) e a lista de **últimas conversas** (tabela ou Kanban).
7. Cada conversa pode receber um **responsável** (configurável em `RESPONSIBLES`), salvo como variável SendPulse `responsavel` e também no Supabase (backup).

> A SendPulse não expõe um endpoint direto de “contatos por fluxo” de chatbot. Por isso a ligação é feita pela variável `funil`. Se você mudar o nome da variável, ajuste `SENDPULSE_FLOW_FIELD`.

## Rodando localmente

```bash
npm install
# um .env já foi criado e está ignorado pelo Git — preencha as variáveis nele
npm run dev
```

Abra http://localhost:3000.

## Autenticação da SendPulse

O app aceita:

- `SENDPULSE_API_KEY` (token estático), **ou**
- `SENDPULSE_CLIENT_ID` + `SENDPULSE_CLIENT_SECRET` (OAuth, com renovação automática do token).

Se os dois estiverem presentes, a API key tem prioridade.

`SENDPULSE_API_BASE_URL` deve ser a raiz (`https://api.sendpulse.com`); o app adiciona automaticamente `/whatsapp` nas consultas de bot, fluxo, chat e contato, mas mantém `/oauth/access_token` na raiz.

## Meta Ads

Preencha `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID` (com prefixo `act_`) e, se necessário, `META_API_VERSION` e `META_DATE_PRESET`. Sem essas variáveis o dashboard continua funcionando, mas os cards e a aba Meta mostram que a fonte não está conectada — não há dados fictícios.

O **ROI** é calculado a partir dos `action_values` do Graph API (`(receita - gasto) / gasto`). Se a conta não retornar valores de conversão, o KPI mostra `—`.

## Responsável e etapa do funil

- A lista de responsáveis vem de `RESPONSIBLES` (padrão: `Heitor,Thomas`); a variável SendPulse é `RESPONSIBLE_VARIABLE` (padrão: `responsavel`).
- As etapas do funil vêm de `FUNNEL_STAGES` (padrão: `FUP,Ligação,Reunião,Venda`); a variável SendPulse é `FUNNEL_STAGE_VARIABLE` (padrão: `etapa_funil`).
- Toda atribuição é gravada no Supabase (`lead_assignments`) — funciona mesmo sem as variáveis existirem na SendPulse — e espelhada na SendPulse como best-effort.

## Tabela × Kanban

A seção de conversas tem dois modos: **Tabela** (padrão) e **Kanban**. No Kanban, cada etapa do funil é uma coluna (mais a coluna “Sem etapa”); arraste um card de uma coluna para outra para atualizar a etapa do lead — o card permanece na coluna destino e a gravação é imediata (Supabase + eco na SendPulse).

## Anotações por cliente

Ao abrir uma conversa, duas sidebars aparecem: a **conversa** (mensagens, Meta, trackings) e, ao lado, as **Anotações** do cliente. Cada anotação tem data e pode ser excluída; `Ctrl+Enter` salva rápido. As anotações ficam na tabela `lead_notes` do Supabase (acesso somente via `service_role`, RLS ativo sem políticas públicas).

## Filtros

- **Período**: hoje, 7, 15 ou 30 dias (afeta gasto, ROI e conversas).
- **Número**: apenas conversas do número escolhido.
- **Responsável**: todos, um responsável específico ou “Sem responsável”.
- **Busca**: por nome, telefone ou texto da última mensagem.

## LP

A fonte de dados de LP ainda não foi definida. Quando você tiver a API, configure `LP_API_URL` e, se precisar, `LP_API_TOKEN`. O dashboard chamará a URL com `phone` e `contact_id`.

## Deploy na Vercel

1. Importe este repositório na Vercel.
2. Adicione as variáveis do `.env.example` em **Project > Settings > Environment Variables**.
3. Deploy. O framework é detectado automaticamente como Next.js.

## Estrutura

```
app/                    rotas e página do dashboard
components/             interface (dashboard, cards, sidebars)
hooks/                  preferências no localStorage
lib/sendpulse/          cliente, normalização e serviços da SendPulse
lib/meta/               consultas ao Graph API
lib/lp/                 adaptador de LP
lib/dashboard.ts        agregação dos dados
```
