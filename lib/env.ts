import { IntegrationError } from "@/lib/errors";

export interface AppEnv {
  sendpulseApiKey?: string;
  sendpulseClientId?: string;
  sendpulseClientSecret?: string;
  sendpulseApiBaseUrl: string;
  sendpulseFlowField: string;
  sendpulsePageSize: number;
  metaAccessToken?: string;
  metaAdAccountId?: string;
  metaApiVersion: string;
  metaDatePreset: string;
  lpApiUrl?: string;
  lpApiToken?: string;
  responsibleVariable: string;
  responsibleOptions: string[];
  funnelStageVariable: string;
  funnelStages: string[];
  timezone: string;
  supabaseUrl?: string;
  supabaseServiceRoleKey?: string;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function intFrom(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getEnv(): AppEnv {
  const env = process.env;

  return {
    sendpulseApiKey: clean(env.SENDPULSE_API_KEY),
    sendpulseClientId: clean(env.SENDPULSE_CLIENT_ID),
    sendpulseClientSecret: clean(env.SENDPULSE_CLIENT_SECRET),
    sendpulseApiBaseUrl: clean(env.SENDPULSE_API_BASE_URL) ?? "https://api.sendpulse.com",
    sendpulseFlowField: clean(env.SENDPULSE_FLOW_FIELD) ?? "funil",
    sendpulsePageSize: intFrom(env.SENDPULSE_PAGE_SIZE, 1000),
    metaAccessToken: clean(env.META_ACCESS_TOKEN),
    metaAdAccountId: clean(env.META_AD_ACCOUNT_ID),
    metaApiVersion: clean(env.META_API_VERSION) ?? "v24.0",
    metaDatePreset: clean(env.META_DATE_PRESET) ?? "last_30d",
    lpApiUrl: clean(env.LP_API_URL),
    lpApiToken: clean(env.LP_API_TOKEN),
    responsibleVariable: clean(env.RESPONSIBLE_VARIABLE) ?? "responsavel",
    responsibleOptions: (clean(env.RESPONSIBLES) ?? "Heitor,Thomas")
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean),
    funnelStageVariable: clean(env.FUNNEL_STAGE_VARIABLE) ?? "etapa_funil",
    funnelStages: (clean(env.FUNNEL_STAGES) ?? "FUP,Ligação,Reunião,No Show,Fechamento,Venda")
      .split(",")
      .map((stage) => stage.trim())
      .filter(Boolean),
    timezone: clean(env.TIMEZONE) ?? "America/Sao_Paulo",
    supabaseUrl: clean(env.SUPABASE_URL),
    supabaseServiceRoleKey: clean(env.SUPABASE_SERVICE_ROLE_KEY),
  };
}

export function assertSendPulseAuth(env: AppEnv = getEnv()): void {
  const hasApiKey = Boolean(env.sendpulseApiKey);
  const hasOAuth = Boolean(env.sendpulseClientId && env.sendpulseClientSecret);

  if (!hasApiKey && !hasOAuth) {
    throw new IntegrationError(
      "config",
      "Configure SENDPULSE_API_KEY ou SENDPULSE_CLIENT_ID + SENDPULSE_CLIENT_SECRET no .env",
    );
  }
}
