import type { SpContact } from "@/lib/sendpulse/types";
import { contactVariables } from "@/lib/sendpulse/normalize";
import type { LpLeadData, MetaLeadData, TrackingEntry } from "@/lib/types";

interface BuildTrackingsArgs {
  contact: SpContact;
  meta: MetaLeadData;
  lp: LpLeadData;
}

export function buildTrackings({ contact, meta, lp }: BuildTrackingsArgs): TrackingEntry[] {
  const entries: TrackingEntry[] = [];

  for (const [key, value] of Object.entries(contactVariables(contact.variables))) {
    entries.push({ source: "sendpulse", key, value: String(value) });
  }

  for (const tag of contact.tags ?? []) {
    entries.push({ source: "sendpulse", key: "tag", value: tag });
  }

  for (const campaign of meta.matchedCampaigns) {
    entries.push({
      source: "meta",
      key: `campanha:${campaign.id || "sem-id"}`,
      value: `${campaign.name} — ${campaign.leads} leads`,
    });
  }

  for (const [key, value] of Object.entries(lp.fields)) {
    entries.push({ source: "lp", key, value: String(value) });
  }

  return entries;
}
