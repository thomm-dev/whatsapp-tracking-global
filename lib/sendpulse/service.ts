import { errorMessage } from "@/lib/errors";
import { getEnv } from "@/lib/env";
import { sendpulsePost, sendpulseRequest } from "@/lib/sendpulse/client";
import {
  contactStatusLabel,
  contactVariables,
  flowStatus,
  normalizeLabel,
  normalizeMessage,
  phoneString,
  toWhatsAppNumber,
} from "@/lib/sendpulse/normalize";
import type { SpBot, SpChat, SpContact, SpFlow, SpMessage } from "@/lib/sendpulse/types";
import type { ConversationMessage, Funnel, Lead, WhatsAppNumber } from "@/lib/types";

interface FlowIdentity {
  id: string;
  name: string;
  botId: string;
}

interface FlowWithBot extends SpFlow {
  botName: string;
}

function botLabel(bot: SpBot): string {
  return bot.name || bot.channel_data?.name || bot.id;
}

export async function listWhatsAppNumbers(): Promise<WhatsAppNumber[]> {
  const env = getEnv();
  const bots = await sendpulseRequest<SpBot[]>("/bots", { size: env.sendpulsePageSize });

  return (bots ?? [])
    .filter((bot) => (bot.channel ?? "").toUpperCase() === "WHATSAPP" && bot.status === 3)
    .map(toWhatsAppNumber);
}

export async function listRawWhatsAppBots(): Promise<SpBot[]> {
  const env = getEnv();
  const bots = await sendpulseRequest<SpBot[]>("/bots", { size: env.sendpulsePageSize });

  return (bots ?? []).filter((bot) => (bot.channel ?? "").toUpperCase() === "WHATSAPP");
}

export async function listFlows(bots: SpBot[]): Promise<{ flows: FlowWithBot[]; warnings: string[] }> {
  const env = getEnv();
  const activeBots = bots.filter((bot) => bot.status === 3);
  const results = await Promise.allSettled(
    activeBots.map(async (bot) => {
      const flows = await sendpulseRequest<SpFlow[]>("/flows", {
        bot_id: bot.id,
        size: env.sendpulsePageSize,
      });

      return (flows ?? []).map((flow) => ({ ...flow, botName: botLabel(bot) }));
    }),
  );

  const flows: FlowWithBot[] = [];
  const warnings: string[] = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      flows.push(...result.value);
      return;
    }

    warnings.push(`Fluxos do número ${botLabel(activeBots[index])}: ${errorMessage(result.reason)}`);
  });

  return { flows, warnings };
}

export async function listChatsByBot(
  bots: SpBot[],
): Promise<{ chats: Map<string, SpChat[]>; warnings: string[] }> {
  const env = getEnv();
  const activeBots = bots.filter((bot) => bot.status === 3);
  const results = await Promise.allSettled(
    activeBots.map(async (bot) => {
      const chats = await sendpulseRequest<SpChat[]>("/chats", {
        bot_id: bot.id,
        size: env.sendpulsePageSize,
      });

      return { botId: bot.id, chats: chats ?? [] };
    }),
  );

  const chats = new Map<string, SpChat[]>();
  const warnings: string[] = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      chats.set(result.value.botId, result.value.chats);
      return;
    }

    warnings.push(`Conversas do número ${botLabel(activeBots[index])}: ${errorMessage(result.reason)}`);
  });

  return { chats, warnings };
}

export function matchesFlow(contact: SpContact, flow: FlowIdentity, field: string): boolean {
  const variables = contactVariables(contact.variables);
  const values = [variables[field], variables.funil, variables.flow, variables.funnel, variables.utm_campaign]
    .filter((value) => value !== undefined && value !== null)
    .map((value) => normalizeLabel(String(value)));

  const flowLabels = [normalizeLabel(flow.name), normalizeLabel(flow.id)].filter(Boolean);
  const tagLabels = (contact.tags ?? []).map(normalizeLabel);

  return (
    values.some((value) => flowLabels.includes(value)) ||
    tagLabels.some((tag) => flowLabels.includes(tag))
  );
}

export function leadFromContact(
  contact: SpContact,
  flowId = "",
  flowName = "",
  botName = "",
  lastMessagePreview: string | null = null,
  unread = 0,
): Lead {
  const env = getEnv();
  const variables = contactVariables(contact.variables);
  const responsibleValue = variables[env.responsibleVariable];
  const stageValue = variables[env.funnelStageVariable];

  return {
    id: contact.id,
    botId: contact.bot_id ?? "",
    botName,
    name: contact.channel_data?.name || contact.channel_data?.username || "Lead sem nome",
    phone: phoneString(contact.channel_data?.phone),
    channelUserId: contact.channel_data?.user_id ?? null,
    statusCode: contact.status ?? 0,
    statusLabel: contactStatusLabel(contact.status),
    tags: contact.tags ?? [],
    variables,
    lastActivityAt: contact.last_activity_at ?? null,
    created_at: contact.created_at ?? null,
    lastMessagePreview,
    unread,
    funnelId: flowId,
    funnelName: flowName,
    responsible: typeof responsibleValue === "string" ? responsibleValue : null,
    stage: typeof stageValue === "string" && stageValue ? stageValue : null,
  };
}

function messagePreview(message: SpMessage | null | undefined): string | null {
  if (!message) return null;
  return normalizeMessage(message).text;
}

export function leadFromChat(chat: SpChat, flow: FlowIdentity, botName: string): Lead {
  return leadFromContact(
    chat.contact,
    flow.id,
    flow.name,
    botName,
    messagePreview(chat.inbox_last_message),
    chat.inbox_unread ?? 0,
  );
}


export function buildFunnels(
  flows: FlowWithBot[],
  chatsByBot: Map<string, SpChat[]>,
  field: string,
): Funnel[] {
  return flows.map((flow) => {
    const chats = chatsByBot.get(flow.bot_id) ?? [];
    const identity: FlowIdentity = { id: flow.id, name: flow.name ?? flow.id, botId: flow.bot_id };

    return {
      id: flow.id,
      botId: flow.bot_id,
      botName: flow.botName,
      name: flow.name ?? "Fluxo sem nome",
      status: flowStatus(flow.status),
      trigger: flow.triggers?.[0]?.name ?? null,
      leadsCount: chats.filter((chat) => matchesFlow(chat.contact, identity, field)).length,
    };
  });
}

export function buildRecentConversations(
  bots: SpBot[],
  chatsByBot: Map<string, SpChat[]>,
  limit = 50,
): Lead[] {
  const result: Lead[] = [];

  for (const [botId, chats] of chatsByBot.entries()) {
    const bot = bots.find((item) => item.id === botId);
    const botName = bot ? botLabel(bot) : botId;
    const identity: FlowIdentity = { id: "", name: "", botId };

    for (const chat of chats) {
      const lead = leadFromChat(chat, identity, botName);

      // Fallback: garante o bot consultado quando o contato não traz bot_id
      // (é o que permite filtrar conversas por número).
      if (!lead.botId) lead.botId = botId;

      if (!lead.lastActivityAt && chat.inbox_last_message?.created_at) {
        lead.lastActivityAt = chat.inbox_last_message.created_at;
      }

      result.push(lead);
    }
  }

  return result
    .sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""))
    .slice(0, limit);
}

/** Nome/telefone atuais do contato (best-effort, para snapshot no Supabase). */
export async function getContactSnapshot(
  contactId: string,
): Promise<{ name: string | null; phone: string | null }> {
  try {
    const contact = await sendpulseRequest<SpContact>("/contacts/get", { id: contactId });

    return {
      name: contact.channel_data?.name || contact.channel_data?.username || null,
      phone: phoneString(contact.channel_data?.phone),
    };
  } catch {
    return { name: null, phone: null };
  }
}

export async function setContactResponsible(contactId: string, responsible: string | null): Promise<void> {
  const env = getEnv();

  await sendpulsePost("/contacts/setVariable", {
    contact_id: contactId,
    variables: [
      {
        variable_name: env.responsibleVariable,
        variable_value: responsible ?? "",
      },
    ],
  });
}

export async function setContactStage(contactId: string, stage: string | null): Promise<void> {
  const env = getEnv();

  await sendpulsePost("/contacts/setVariable", {
    contact_id: contactId,
    variables: [
      {
        variable_name: env.funnelStageVariable,
        variable_value: stage ?? "",
      },
    ],
  });
}

export async function getFlowLeads(input: {
  botId: string;
  flowId: string;
  flowName?: string;
  botName?: string;
}): Promise<Lead[]> {
  const env = getEnv();
  const chats = await sendpulseRequest<SpChat[]>("/chats", {
    bot_id: input.botId,
    size: env.sendpulsePageSize,
  });

  const identity: FlowIdentity = {
    id: input.flowId,
    name: input.flowName ?? input.flowId,
    botId: input.botId,
  };

  return (chats ?? [])
    .filter((chat) => matchesFlow(chat.contact, identity, env.sendpulseFlowField))
    .map((chat) => leadFromChat(chat, identity, input.botName ?? input.botId));
}

export async function getContactWithMessages(
  contactId: string,
): Promise<{ contact: SpContact; messages: ConversationMessage[] }> {
  const env = getEnv();
  const [contact, messages] = await Promise.all([
    sendpulseRequest<SpContact>("/contacts/get", { id: contactId }),
    sendpulseRequest<SpMessage[]>("/chats/messages", {
      contact_id: contactId,
      size: env.sendpulsePageSize,
      order: "asc",
    }),
  ]);

  return {
    contact,
    // A API às vezes ignora `order` e devolve as mais recentes primeiro:
    // ordena por data para garantir cronologia (mais antiga em cima).
    messages: (messages ?? [])
      .map(normalizeMessage)
      .sort((a, b) => messageTime(a.createdAt) - messageTime(b.createdAt)),
  };
}

/** Converte `created_at` (ISO ou epoch em s/ms) em timestamp comparável. */
function messageTime(value: string | null): number {
  if (!value) return 0;
  if (/^\d+$/.test(value)) {
    const epoch = Number(value);
    return epoch < 1e12 ? epoch * 1000 : epoch;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}
