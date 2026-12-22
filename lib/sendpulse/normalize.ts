import type { SpContact, SpMessage } from "@/lib/sendpulse/types";
import type { ConversationMessage, FunnelStatus, WhatsAppNumber } from "@/lib/types";

export function normalizeLabel(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function contactVariables(
  value: SpContact["variables"],
): Record<string, string | number | boolean> {
  if (!value || Array.isArray(value)) return {};

  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string | number | boolean] => {
      const item = entry[1];
      return typeof item === "string" || typeof item === "number" || typeof item === "boolean";
    }),
  );
}

export function phoneString(phone: number | string | null | undefined): string | null {
  if (phone === null || phone === undefined || phone === "") return null;
  return String(phone);
}

export function numberStatusLabel(status: number | undefined): string {
  switch (status) {
    case 1:
      return "Novo";
    case 2:
      return "Reconectar";
    case 3:
      return "Online";
    case 4:
      return "Excluído";
    case 5:
      return "Inativo";
    case 8:
      return "Aguardando exclusão";
    case 10:
      return "Ativando";
    case 11:
      return "Ação necessária";
    case 12:
      return "Desativado";
    default:
      return "Desconhecido";
  }
}

export function contactStatusLabel(status: number | undefined): string {
  switch (status) {
    case 0:
      return "Novo";
    case 1:
      return "Ativo";
    case 2:
      return "Descadastrado";
    case 3:
      return "Desabilitado";
    case 4:
      return "Bloqueado";
    case 5:
      return "Referência";
    case 6:
      return "Excluído";
    case 7:
      return "Inválido";
    case 8:
      return "Indicação";
    case 9:
      return "Duplicado";
    default:
      return "Desconhecido";
  }
}

export function flowStatus(status: number | undefined): FunnelStatus {
  if (status === 1) return "active";
  if (status === 4) return "draft";
  return "inactive";
}

function messagePayload(message: SpMessage): Record<string, unknown> {
  if (!message.data || Array.isArray(message.data)) return {};
  return message.data;
}

function textFromPayload(payload: Record<string, unknown>): string {
  const text = payload.text;

  if (typeof text === "string") return text;
  if (text && typeof text === "object") {
    const body = (text as Record<string, unknown>).body;
    if (typeof body === "string") return body;
  }

  const body = payload.body;
  if (typeof body === "string") return body;

  return "";
}

export function normalizeMessage(message: SpMessage): ConversationMessage {
  const payload = messagePayload(message);

  return {
    id: message.id,
    direction: message.direction === 1 ? "in" : "out",
    type: message.type ?? "unknown",
    text: textFromPayload(payload) || `[${message.type ?? "mensagem"}]`,
    createdAt: message.created_at ?? null,
    status: message.status ?? null,
  };
}

export function isOnlineNumber(bot: { status?: number }): boolean {
  return bot.status === 3;
}

export function toWhatsAppNumber(bot: import("@/lib/sendpulse/types").SpBot): WhatsAppNumber {
  return {
    id: bot.id,
    name: bot.name || bot.channel_data?.name || "Número sem nome",
    phone: phoneString(bot.channel_data?.phone),
    statusCode: bot.status ?? 0,
    statusLabel: numberStatusLabel(bot.status),
    isOnline: isOnlineNumber(bot),
    unread: bot.inbox?.unread ?? 0,
    receivedMessages: bot.inbox?.total ?? 0,
  };
}
