import type { LucideIcon } from "lucide-react";
import { BadgeCheck, CalendarCheck, PhoneCall, Repeat, UserX, TrendingUpDown } from "lucide-react";

export type StageTone = "sky" | "amber" | "violet" | "emerald" | "slate" | "cyan" | "rose";

export interface StageMeta {
  icon: LucideIcon;
  tone: StageTone;
}

/** Ícone e tom de cada etapa do funil (na ordem de FUNNEL_STAGES). */
export const STAGE_META: StageMeta[] = [
  { icon: Repeat, tone: "sky" },           // FUP
  { icon: PhoneCall, tone: "amber" },      // Ligação
  { icon: CalendarCheck, tone: "violet" }, // Reunião
  { icon: UserX, tone: "cyan" },           // No Show
  { icon: TrendingUpDown, tone: "rose" },  // Fechamento
  { icon: BadgeCheck, tone: "emerald" },   // Venda
];
