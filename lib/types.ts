export type FunnelStatus = "active" | "inactive" | "draft";
export type MessageDirection = "in" | "out";

export interface WhatsAppNumber {
  id: string;
  name: string;
  phone: string | null;
  statusCode: number;
  statusLabel: string;
  isOnline: boolean;
  unread: number;
  receivedMessages: number;
}

export interface Funnel {
  id: string;
  botId: string;
  botName: string;
  name: string;
  status: FunnelStatus;
  trigger: string | null;
  leadsCount: number;
}

export interface Lead {
  id: string;
  botId: string;
  botName: string;
  name: string;
  phone: string | null;
  channelUserId: string | null;
  statusCode: number;
  statusLabel: string;
  tags: string[];
  variables: Record<string, string | number | boolean>;
  lastActivityAt: string | null;
  created_at?: string | null; // SendPulse field para novos leads
  lastMessagePreview: string | null;
  unread: number;
  funnelId: string;
  funnelName: string;
  responsible: string | null;
  stage: string | null;
}

export interface ConversationMessage {
  id: string;
  direction: MessageDirection;
  type: string;
  text: string;
  createdAt: string | null;
  status: number | null;
}

export interface CampaignSummary {
  id: string;
  name: string;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  leads: number;
  cpl: number | null;
}

export interface MetaDailyPoint {
  date: string;
  spend: number;
  revenue: number;
  leads: number;
}

export interface MetaLeadData {
  configured: boolean;
  matchedCampaigns: CampaignSummary[];
  totalCampaigns: number;
  error: string | null;
}

export interface LpLeadData {
  configured: boolean;
  fields: Record<string, string | number | boolean>;
  error: string | null;
}

export interface TrackingEntry {
  source: "sendpulse" | "meta" | "lp";
  key: string;
  value: string;
}

export interface LeadDetail {
  lead: Lead;
  conversation: ConversationMessage[];
  tags: string[];
  meta: MetaLeadData;
  lp: LpLeadData;
  trackings: TrackingEntry[];
}

export interface SourceState {
  sendpulse: boolean;
  meta: boolean;
  lp: boolean;
}

export interface DashboardData {
  numbers: WhatsAppNumber[];
  flows: Funnel[];
  campaigns: CampaignSummary[];
  metaDaily: MetaDailyPoint[];
  recentConversations: Lead[];
  responsibleOptions: string[];
  funnelStages: string[];
  stageCounts: Record<string, number>;
  range: { from: string; to: string };
  totals: {
    activeNumbers: number;
    activeFlows: number;
    leadsInFlows: number;
    newLeadsToday: number;
    metaSpend: number | null;
    metaRevenue: number | null;
    roas: number | null;
  };
  sources: SourceState;
  warnings: string[];
}
