import type { LucideIcon } from "lucide-react";
import { BadgeCheck, CalendarCheck, PhoneCall, Repeat } from "lucide-react";

export type StageTone = "sky" | "amber" | "violet" | "emerald" | "slate";

export interface StageMeta {
  icon: LucideIcon;
  tone: StageTone;
}

/** Ícone e tom de cada etapa do funil (na ordem de FUNNEL_STAGES). */
export const STAGE_META: StageMeta[] = [
  { icon: Repeat, tone: "sky" },
  { icon: PhoneCall, tone: "amber" },
  { icon: CalendarCheck, tone: "violet" },
  { icon: BadgeCheck, tone: "emerald" },
];
