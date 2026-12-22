import { errorMessage } from "@/lib/errors";
import { getEnv, type AppEnv } from "@/lib/env";
import { fetchJson } from "@/lib/http";
import { contactVariables, normalizeLabel } from "@/lib/sendpulse/normalize";
import type { SpContact } from "@/lib/sendpulse/types";
import type { CampaignSummary, MetaDailyPoint, MetaLeadData } from "@/lib/types";

interface GraphAction {
  action_type?: string;
  value?: string | number;
}

interface GraphInsight {
  campaign_id?: string;
  campaign_name?: string;
  date_start?: string;
  spend?: string | number;
  impressions?: string | number;
  clicks?: string | number;
  actions?: GraphAction[];
  action_values?: GraphAction[];
}

export interface CampaignResult {
  configured: boolean;
  campaigns: CampaignSummary[];
  daily: MetaDailyPoint[];
  revenue: number;
  error: string | null;
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sumActions(actions: GraphAction[] | undefined, match?: (type: string) => boolean): number {
  return (actions ?? []).reduce((total, action) => {
    const type = normalizeLabel(action.action_type);
    if (match && !match(type)) return total;
    return total + toNumber(action.value);
  }, 0);
}

export interface DateRange {
  from: string;
  to: string;
}

async function fetchInsights(
  env: AppEnv,
  includeActionValues: boolean,
  range?: DateRange,
): Promise<GraphInsight[]> {
  const fields = ["campaign_id", "campaign_name", "date_start", "spend", "impressions", "clicks", "actions"];
  if (includeActionValues) fields.push("action_values");

  const params = new URLSearchParams({
    level: "campaign",
    fields: fields.join(","),
    time_increment: "1",
    limit: "1000",
  });

  if (range) {
    // Período explícito enviado pelo dashboard (padrão: hoje).
    params.set("time_range", JSON.stringify({ since: range.from, until: range.to }));
  } else {
    params.set("date_preset", env.metaDatePreset);
  }

  const result = await fetchJson<{ data?: GraphInsight[] }>(
    `https://graph.facebook.com/${env.metaApiVersion}/${env.metaAdAccountId}/insights?${params.toString()}`,
    { headers: { Authorization: `Bearer ${env.metaAccessToken}` } },
    "meta",
  );

  return result.data ?? [];
}

export async function getCampaignInsights(range?: DateRange): Promise<CampaignResult> {
  const env = getEnv();

  if (!env.metaAccessToken || !env.metaAdAccountId) {
    return {
      configured: false,
      campaigns: [],
      daily: [],
      revenue: 0,
      error: "META_ACCESS_TOKEN e META_AD_ACCOUNT_ID não configurados",
    };
  }

  let rows: GraphInsight[];

  try {
    rows = await fetchInsights(env, true, range);
  } catch (error) {
    const message = errorMessage(error);

    if (!/action_values|unsupported|unknown field|invalid/i.test(message)) {
      return { configured: true, campaigns: [], daily: [], revenue: 0, error: message };
    }

    try {
      rows = await fetchInsights(env, false, range);
    } catch (fallbackError) {
      return {
        configured: true,
        campaigns: [],
        daily: [],
        revenue: 0,
        error: errorMessage(fallbackError),
      };
    }
  }

  const byId = new Map<string, CampaignSummary>();
  const byDate = new Map<string, MetaDailyPoint>();

  for (const row of rows) {
    const spend = toNumber(row.spend);
    const revenue = sumActions(row.action_values);
    const leads = sumActions(row.actions, (type) => type.includes("lead"));
    const impressions = toNumber(row.impressions);
    const clicks = toNumber(row.clicks);

    const id = row.campaign_id ?? "";
    const campaign =
      byId.get(id) ??
      ({ id, name: row.campaign_name ?? "Campanha sem nome", spend: 0, revenue: 0, impressions: 0, clicks: 0, leads: 0, cpl: null } satisfies CampaignSummary);

    campaign.spend += spend;
    campaign.revenue += revenue;
    campaign.impressions += impressions;
    campaign.clicks += clicks;
    campaign.leads += leads;
    campaign.cpl = campaign.leads > 0 ? campaign.spend / campaign.leads : null;
    byId.set(id, campaign);

    const date = row.date_start ?? "";
    const daily =
      byDate.get(date) ?? ({ date, spend: 0, revenue: 0, leads: 0 } satisfies MetaDailyPoint);

    daily.spend += spend;
    daily.revenue += revenue;
    daily.leads += leads;
    byDate.set(date, daily);
  }

  const campaigns = [...byId.values()].sort((a, b) => b.spend - a.spend);
  const daily = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const revenue = campaigns.reduce((total, campaign) => total + campaign.revenue, 0);

  return { configured: true, campaigns, daily, revenue, error: null };
}

export function matchCampaignsForContact(
  contact: SpContact,
  result: CampaignResult,
): MetaLeadData {
  const variables = contactVariables(contact.variables);
  const values = Object.values(variables)
    .map((value) => normalizeLabel(String(value)))
    .filter(Boolean);
  const tags = (contact.tags ?? []).map(normalizeLabel);
  const keys = new Set([...values, ...tags]);

  const matchedCampaigns = result.campaigns.filter((campaign) => {
    const name = normalizeLabel(campaign.name);
    const id = normalizeLabel(campaign.id);
    return Boolean(name && id && (keys.has(name) || keys.has(id)));
  });

  return {
    configured: result.configured,
    matchedCampaigns,
    totalCampaigns: result.campaigns.length,
    error: result.error,
  };
}
