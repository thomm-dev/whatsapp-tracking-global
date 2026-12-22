import { getEnv } from "@/lib/env";
import { getCampaignInsights, matchCampaignsForContact, type DateRange } from "@/lib/meta/service";
import { getLpData } from "@/lib/lp/service";
import {
  buildFunnels,
  buildRecentConversations,
  getContactWithMessages,
  leadFromContact,
  listChatsByBot,
  listFlows,
  listRawWhatsAppBots,
} from "@/lib/sendpulse/service";
import { toWhatsAppNumber } from "@/lib/sendpulse/normalize";
import { applySupabaseAssignments } from "@/lib/supabase";
import { buildTrackings } from "@/lib/trackings";
import type { DashboardData, Lead, LeadDetail } from "@/lib/types";

export async function getDashboardData(range?: DateRange): Promise<DashboardData> {
  const env = getEnv();
  const activeRange = range ?? todayRange();
  const bots = await listRawWhatsAppBots();

  const [flowResult, chatResult] = await Promise.all([
    listFlows(bots),
    listChatsByBot(bots),
  ]);

  const campaignsResult = await getCampaignInsights(activeRange);
  const flows = buildFunnels(flowResult.flows, chatResult.chats, env.sendpulseFlowField);
  const numbers = bots.filter((bot) => bot.status === 3).map(toWhatsAppNumber);
  // Lista completa (sem corte) para contar as etapas do funil,
  // e as 200 mais recentes para a tabela de conversas — sem filtro de data,
  // para que leads antigos continuem visíveis.
  const builtLeads = buildRecentConversations(bots, chatResult.chats, Number.POSITIVE_INFINITY);
  // Responsável/etapa vêm do Supabase (gravação autoritativa do dashboard);
  // a variável da SendPulse é o eco best-effort.
  const assigned = await applySupabaseAssignments(builtLeads);
  const recentConversations = assigned.leads.slice(0, 200);
  const stageCounts = countStages(assigned.leads, env.funnelStages);
  // Contatos criados hoje (fuso configurado em TIMEZONE, padrão America/Sao_Paulo).
  const newLeadsToday = countCreatedToday(assigned.leads, env.timezone);

  const warnings = [...flowResult.warnings, ...chatResult.warnings, ...(assigned.warning ? [assigned.warning] : [])];
  if (campaignsResult.error) warnings.push(`Meta Ads: ${campaignsResult.error}`);

  const metaSpend = campaignsResult.configured
    ? campaignsResult.campaigns.reduce((total, campaign) => total + campaign.spend, 0)
    : null;
  const metaRevenue = campaignsResult.configured ? campaignsResult.revenue : null;
  // ROAS = receita / gasto (diferente de ROI, que desconta o gasto).
  const roas =
    metaSpend !== null && metaSpend > 0 && metaRevenue !== null && metaRevenue > 0
      ? metaRevenue / metaSpend
      : null;

  return {
    numbers,
    flows,
    campaigns: campaignsResult.campaigns,
    metaDaily: campaignsResult.daily,
    recentConversations,
    responsibleOptions: env.responsibleOptions,
    funnelStages: env.funnelStages,
    stageCounts,
    range: activeRange,
    totals: {
      activeNumbers: numbers.length,
      activeFlows: flows.filter((flow) => flow.status === "active").length,
      leadsInFlows: flows.reduce((total, flow) => total + flow.leadsCount, 0),
      newLeadsToday,
      metaSpend,
      metaRevenue,
      roas,
    },
    sources: {
      sendpulse: true,
      meta: campaignsResult.configured,
      lp: Boolean(env.lpApiUrl),
    },
    warnings,
  };
}

/** Conta leads por etapa do funil (variável SendPulse da etapa). */
function countStages(leads: Lead[], stages: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const stage of stages) counts[stage] = 0;

  for (const lead of leads) {
    if (lead.stage && lead.stage in counts) counts[lead.stage] += 1;
  }

  return counts;
}

/** Data local (YYYY-MM-DD) de um instante, no fuso informado. */
function localDate(value: Date, timeZone: string): string {
  // en-CA formata como YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(value);
}

/** Conta contatos criados hoje (fuso do TIMEZONE). */
function countCreatedToday(leads: Lead[], timeZone: string): number {
  const today = localDate(new Date(), timeZone);

  return leads.reduce((total, lead) => {
    if (!lead.created_at) return total;
    const created = localDate(new Date(lead.created_at), timeZone);
    return created === today ? total + 1 : total;
  }, 0);
}

/** Período padrão: dia atual no fuso do servidor. */
function todayRange(): DateRange {
  const now = new Date();
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  return { from: iso(now), to: iso(now) };
}

export async function getLeadDetailData(contactId: string): Promise<LeadDetail> {
  const { contact, messages } = await getContactWithMessages(contactId);
  const campaignsResult = await getCampaignInsights();
  const meta = matchCampaignsForContact(contact, campaignsResult);
  const lp = await getLpData(contact);
  const lead = leadFromContact(contact, "", "", contact.bot_id ?? "");
  const assigned = await applySupabaseAssignments([lead]);

  return {
    lead: assigned.leads[0],
    conversation: messages,
    tags: contact.tags ?? [],
    meta,
    lp,
    trackings: buildTrackings({ contact, meta, lp }),
  };
}
