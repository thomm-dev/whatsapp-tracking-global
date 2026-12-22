import { errorMessage } from "@/lib/errors";
import { getEnv } from "@/lib/env";
import { fetchJson } from "@/lib/http";
import { phoneString } from "@/lib/sendpulse/normalize";
import type { SpContact } from "@/lib/sendpulse/types";
import type { LpLeadData } from "@/lib/types";

function flatten(record: unknown): Record<string, string | number | boolean> {
  if (!record || typeof record !== "object" || Array.isArray(record)) return {};

  return Object.fromEntries(
    Object.entries(record as Record<string, unknown>).filter((entry): entry is [string, string | number | boolean] => {
      const value = entry[1];
      return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
    }),
  );
}

export async function getLpData(contact: SpContact): Promise<LpLeadData> {
  const env = getEnv();

  if (!env.lpApiUrl) {
    return {
      configured: false,
      fields: {},
      error: "LP_API_URL não configurada",
    };
  }

  const url = new URL(env.lpApiUrl);
  const phone = phoneString(contact.channel_data?.phone);

  if (phone) url.searchParams.set("phone", phone);
  url.searchParams.set("contact_id", contact.id);

  try {
    const result = await fetchJson<Record<string, unknown>>(
      url.toString(),
      {
        headers: env.lpApiToken ? { Authorization: `Bearer ${env.lpApiToken}` } : {},
      },
      "lp",
    );

    return { configured: true, fields: flatten(result), error: null };
  } catch (error) {
    return { configured: true, fields: {}, error: errorMessage(error) };
  }
}
