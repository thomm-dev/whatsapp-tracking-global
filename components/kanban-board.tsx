"use client";

import { useRef, useState } from "react";
import { GripVertical, Inbox, Loader2, Repeat } from "lucide-react";
import { RelativeDate } from "@/components/relative-date";
import { STAGE_META, type StageMeta, type StageTone } from "@/components/stage-meta";
import type { Lead } from "@/lib/types";

interface KanbanBoardProps {
  /** Conversas já filtradas (período, número, busca e aba). */
  conversations: Lead[];
  funnelStages: string[];
  responsibleOptions: string[];
  /** Lead com gravação de etapa em andamento. */
  stagingId: string | null;
  /** Lead com gravação de responsável em andamento. */
  assigningId: string | null;
  onStageChange: (contactId: string, stage: string | null) => void;
  onResponsibleChange: (contactId: string, responsible: string | null) => void;
  onOpen: (lead: Lead) => void;
}

const TONE_CHIP: Record<StageTone, string> = {
  emerald: "bg-emerald-50 text-emerald-600",
  sky: "bg-sky-50 text-sky-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
  slate: "bg-slate-100 text-slate-500",
  cyan: "bg-cyan-50 text-cyan-600",
  rose: "bg-rose-50 text-rose-600",
};

/** Chave da coluna de leads sem etapa atribuída. */
const UNASSIGNED = "__sem-etapa";

interface Column {
  key: string;
  label: string;
  /** Etapa gravada nos leads desta coluna (null = sem etapa). */
  stage: string | null;
  tone: StageTone;
  meta: StageMeta | null;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    // Array.from itera por code points: evita surrogates soltos que o
    // servidor serializa como U+FFFD e quebram a hidratação.
    .map((part) => Array.from(part)[0]?.toUpperCase() ?? "")
    .join("");
}

export default function KanbanBoard({
  conversations,
  funnelStages,
  responsibleOptions,
  stagingId,
  assigningId,
  onStageChange,
  onResponsibleChange,
  onOpen,
}: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverColumn, setHoverColumn] = useState<string | null>(null);
  // Alguns navegadores disparam click após o drop; o flag evita abrir o
  // painel de detalhes logo após arrastar um card.
  const suppressClick = useRef(false);

  const columns: Column[] = [
    { key: UNASSIGNED, label: "Sem etapa", stage: null, tone: "slate", meta: null },
    ...funnelStages.map((stage, index) => ({
      key: stage,
      label: stage,
      stage,
      tone: STAGE_META[index]?.tone ?? "sky",
      meta: STAGE_META[index] ?? null,
    })),
  ];

  function handleDrop(columnKey: string) {
    const id = draggingId;
    setDraggingId(null);
    setHoverColumn(null);

    if (!id) return;

    const lead = conversations.find((item) => item.id === id);
    if (!lead) return;

    const target = columnKey === UNASSIGNED ? null : columnKey;
    if ((lead.stage ?? null) === target) return;

    onStageChange(id, target);
  }

  return (
    <div className="px-5 py-4">
      <p className="mb-3 text-[11px] text-slate-400">
        Arraste os cards entre as etapas para mover o lead no funil. Clique para abrir os detalhes.
      </p>

      <div className="flex gap-3 overflow-x-auto pb-2">
        {columns.map((column) => {
          const leads = conversations.filter((lead) => (lead.stage ?? null) === column.stage);
          const isHover = hoverColumn === column.key;
          const Icon = column.key === UNASSIGNED ? Inbox : (column.meta?.icon ?? Repeat);
          const chip = TONE_CHIP[column.tone];

          return (
            <section
              key={column.key}
              aria-label={`Etapa ${column.label}`}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setHoverColumn(column.key);
              }}
              onDragLeave={(event) => {
                // Só sai quando o ponteiro deixa a coluna de fato (e não ao
                // passar sobre um card filho).
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setHoverColumn((current) => (current === column.key ? null : current));
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDrop(column.key);
              }}
              className={`flex min-w-60 flex-1 flex-col rounded-xl border transition ${
                isHover
                  ? "border-sky-300 bg-sky-50/60 ring-2 ring-sky-200"
                  : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <header className="flex items-center gap-2 px-3 py-2.5">
                <span className={`flex h-6 w-6 items-center justify-center rounded-md ${chip}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-xs font-semibold text-slate-700">{column.label}</span>
                <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  {leads.length}
                </span>
              </header>

              <div className="flex max-h-[65vh] min-h-16 flex-col gap-2 overflow-y-auto px-2 pb-2">
                {leads.map((lead) => (
                  <article
                    key={lead.id}
                    draggable
                    onDragStart={(event) => {
                      setDraggingId(lead.id);
                      event.dataTransfer.setData("text/plain", lead.id);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setHoverColumn(null);
                      suppressClick.current = true;
                    }}
                    onClick={() => {
                      if (suppressClick.current) {
                        suppressClick.current = false;
                        return;
                      }
                      onOpen(lead);
                    }}
                    className={`group cursor-pointer rounded-lg border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm ${
                      draggingId === lead.id ? "opacity-50" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div
                        suppressHydrationWarning
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600"
                      >
                        {initials(lead.name) || "?"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <GripVertical className="h-3 w-3 shrink-0 text-slate-300 group-hover:text-slate-400" />
                          <p className="truncate text-xs font-medium text-slate-800">{lead.name}</p>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">{lead.phone ?? "—"}</p>
                      </div>
                      {stagingId === lead.id && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-50">
                          <Loader2 className="h-3 w-3 animate-spin text-sky-600" />
                        </span>
                      )}
                    </div>

                    {lead.lastMessagePreview && (
                      <p className="mt-2 line-clamp-2 rounded-md bg-slate-50 px-2 py-1.5 text-[11px] leading-4 text-slate-500">
                        {lead.lastMessagePreview}
                      </p>
                    )}

                    <div
                      className="mt-2 flex items-center gap-1.5"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {assigningId === lead.id && (
                        <Loader2 className="h-3 w-3 shrink-0 animate-spin text-slate-400" />
                      )}
                      <select
                        value={lead.responsible ?? ""}
                        disabled={assigningId === lead.id}
                        onChange={(event) => onResponsibleChange(lead.id, event.target.value || null)}
                        aria-label={`Responsável de ${lead.name}`}
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 outline-none transition focus:border-slate-400 disabled:opacity-60"
                      >
                        <option value="">Sem responsável</option>
                        {responsibleOptions.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="mt-2 text-[10px] text-slate-400">
                      <RelativeDate value={lead.lastActivityAt} />
                    </p>
                  </article>
                ))}

                {leads.length === 0 && (
                  <div className="flex min-h-16 flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center">
                    <p className="text-[11px] text-slate-400">
                      {isHover ? "Solte para mover" : "Nenhum lead"}
                    </p>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
