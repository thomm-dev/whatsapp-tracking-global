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
  // e as 50 mais recentes para a tabela de conversas.
  const builtLeads = buildRecentConversations(bots, chatResult.chats, Number.POSITIVE_INFINITY);
  // Responsável/etapa vêm do Supabase (gravação autoritativa do dashboard);
  // a variável da SendPulse é o eco best-effort.
  const assigned = await applySupabaseAssignments(builtLeads);
  const recentConversations = assigned.leads.slice(0, 50);
  const stageCounts = countStages(assigned.leads, env.funnelStages);

  const warnings = [...flowResult.warnings, ...chatResult.warnings, ...(assigned.warning ? [assigned.warning] : [])];
  if (campaignsResult.error) warnings.push(`Meta Ads: ${campaignsResult.error}`);

  const metaSpend = campaignsResult.configured
    ? campaignsResult.campaigns.reduce((total, campaign) => total + campaign.spend, 0)
    : null;
  const metaRevenue = campaignsResult.configured ? campaignsResult.revenue : null;
  const roi =
    metaSpend !== null && metaSpend > 0 && metaRevenue !== null && metaRevenue > 0
      ? (metaRevenue - metaSpend) / metaSpend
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
      metaSpend,
      metaRevenue,
      roi,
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
