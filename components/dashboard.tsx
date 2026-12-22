"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Columns3,
  Download,
  Loader2,
  Phone,
  RefreshCw,
  Search,
  Table,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import KanbanBoard from "@/components/kanban-board";
import LeadDetailPanel from "@/components/lead-detail-panel";
import { KpiCard, Sparkline, StackedBar } from "@/components/kpi";
import NotePanel from "@/components/note-panel";
import { RelativeDate } from "@/components/relative-date";
import { STAGE_META } from "@/components/stage-meta";
import { errorMessage } from "@/lib/errors";
import { formatCurrency, formatNumber } from "@/lib/format";
import { normalizeLabel } from "@/lib/sendpulse/normalize";
import type { DashboardData, Lead, LeadDetail } from "@/lib/types";

interface DashboardProps {
  initialData: DashboardData;
}

const RANGE_OPTIONS = [
  { days: 1, label: "Hoje" },
  { days: 7, label: "Últimos 7 Dias" },
  { days: 15, label: "Últimos 15 Dias" },
  { days: 30, label: "Últimos 30 Dias" },
] as const;

/** Valor do filtro de responsável que significa "sem responsável". */
const UNASSIGNED_FILTER = "__none";

/** Período local [from, to] para N dias (hoje inclusive). */
function rangeFor(days: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(to.getDate() - (days - 1));
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  return { from: iso(from), to: iso(to) };
}

/** Limites em timestamp do período local. */
function rangeBounds(days: number): { start: number; end: number } {
  const { from, to } = rangeFor(days);
  return {
    start: new Date(`${from}T00:00:00`).getTime(),
    end: new Date(`${to}T23:59:59.999`).getTime(),
  };
}

function inRange(value: string | null, bounds: { start: number; end: number }): boolean {
  if (!value) return false;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return false;
  return time >= bounds.start && time <= bounds.end;
}

async function readJson<T>(response: Response): Promise<T> {
  const body: unknown = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body
        ? String((body as { error?: { message?: string } }).error?.message ?? `HTTP ${response.status}`)
        : `HTTP ${response.status}`;
    throw new Error(message);
  }

  return body as T;
}

function statusTone(label: string): string {
  const normalized = normalizeLabel(label);

  if (normalized === "ativo" || normalized === "online") return "bg-emerald-50 text-emerald-700 border-emerald-100";
  if (normalized.includes("bloque") || normalized.includes("descadastr") || normalized.includes("desabilit")) {
    return "bg-rose-50 text-rose-600 border-rose-100";
  }
  if (normalized.includes("inativo") || normalized.includes("exclu")) return "bg-slate-100 text-slate-500 border-slate-200";
  return "bg-sky-50 text-sky-700 border-sky-100";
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

export default function Dashboard({ initialData }: DashboardProps) {
  const [data, setData] = useState(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [showWarnings, setShowWarnings] = useState(true);

  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"all" | "unassigned" | "assigned">("all");
  const [rangeDays, setRangeDays] = useState<number>(1);
  const [botFilter, setBotFilter] = useState("");
  const [responsibleFilter, setResponsibleFilter] = useState("");
  const [view, setView] = useState<"table" | "kanban">("table");

  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [stagingId, setStagingId] = useState<string | null>(null);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [detail, setDetail] = useState<LeadDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  async function refresh(days: number = rangeDays) {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const range = rangeFor(days);
      const params = new URLSearchParams({ from: range.from, to: range.to });
      const response = await fetch(`/api/dashboard?${params.toString()}`, { cache: "no-store" });
      setData(await readJson<DashboardData>(response));
    } catch (error) {
      setRefreshError(errorMessage(error));
    } finally {
      setRefreshing(false);
    }
  }

  function changeRange(days: number) {
    setRangeDays(days);
    void refresh(days);
  }

  async function assignResponsible(contactId: string, responsible: string | null) {
    setAssigningId(contactId);
    setAssignmentError(null);

    try {
      const response = await fetch(`/api/leads/${encodeURIComponent(contactId)}/responsible`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ responsible }),
        cache: "no-store",
      });
      const result = await readJson<{ ok: boolean; warnings?: string[] }>(response);

      setData((current) => ({
        ...current,
        recentConversations: current.recentConversations.map((lead) =>
          lead.id === contactId ? { ...lead, responsible } : lead,
        ),
      }));

      if (result.warnings?.length) {
        setAssignmentError(`Salvo no Supabase — ${result.warnings.join("; ")}`);
      }
    } catch (error) {
      setAssignmentError(errorMessage(error));
    } finally {
      setAssigningId(null);
    }
  }

  async function assignStage(contactId: string, stage: string | null) {
    setStagingId(contactId);
    setAssignmentError(null);

    try {
      const response = await fetch(`/api/leads/${encodeURIComponent(contactId)}/stage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
        cache: "no-store",
      });
      const result = await readJson<{ ok: boolean; warnings?: string[] }>(response);

      setData((current) => {
        const previous =
          current.recentConversations.find((lead) => lead.id === contactId)?.stage ?? null;
        const stageCounts = { ...current.stageCounts };

        if (previous && previous in stageCounts) {
          stageCounts[previous] = Math.max(0, stageCounts[previous] - 1);
        }
        if (stage && stage in stageCounts) {
          stageCounts[stage] += 1;
        }

        return {
          ...current,
          stageCounts,
          recentConversations: current.recentConversations.map((lead) =>
            lead.id === contactId ? { ...lead, stage } : lead,
          ),
        };
      });
    } catch (error) {
      setAssignmentError(errorMessage(error));
    } finally {
      setStagingId(null);
    }
  }

  async function openLead(lead: Lead) {
    setSelectedLead(lead);
    setDetail(null);
    setDetailLoading(true);
    setDetailError(null);

    try {
      const response = await fetch(`/api/leads/${encodeURIComponent(lead.id)}`, {
        cache: "no-store",
      });
      setDetail(await readJson<LeadDetail>(response));
    } catch (error) {
      setDetailError(errorMessage(error));
    } finally {
      setDetailLoading(false);
    }
  }

  function closeLead() {
    setSelectedLead(null);
    setDetail(null);
    setDetailError(null);
  }

  function exportCsv() {
    const header = ["Lead", "Telefone", "Responsável", "Etapa", "Última mensagem", "Status", "Último contato"];
    const rows = conversations.map((lead) => [
      lead.name,
      lead.phone ?? "",
      lead.responsible ?? "",
      lead.stage ?? "",
      lead.lastMessagePreview ?? "",
      lead.statusLabel,
      lead.lastActivityAt ?? "",
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "conversas.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && selectedLead) closeLead();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLead]);

  // O "hoje" do servidor pode divergir do fuso local (ex.: Vercel em UTC):
  // recarrega uma única vez se o período inicial não bater com o dia local.
  useEffect(() => {
    const local = rangeFor(1);
    if (initialData.range.from !== local.from || initialData.range.to !== local.to) {
      void refresh(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const term = normalizeLabel(search);
  const bounds = rangeBounds(rangeDays);

  // Base: conversas do período selecionado e do número escolhido.
  const periodConversations = data.recentConversations.filter((lead) => {
    if (botFilter && lead.botId !== botFilter) return false;
    if (responsibleFilter === UNASSIGNED_FILTER) {
      if (lead.responsible) return false;
    } else if (responsibleFilter && lead.responsible !== responsibleFilter) {
      return false;
    }
    return inRange(lead.lastActivityAt, bounds);
  });

  const conversations = periodConversations.filter((lead) => {
    if (tab === "unassigned" && lead.responsible) return false;
    if (tab === "assigned" && !lead.responsible) return false;
    if (term && !normalizeLabel(`${lead.name} ${lead.phone ?? ""} ${lead.lastMessagePreview ?? ""}`).includes(term)) {
      return false;
    }
    return true;
  });

  const unassignedCount = periodConversations.filter((lead) => !lead.responsible).length;
  const assignedCount = periodConversations.length - unassignedCount;

  const spendSeries = data.metaDaily.map((point) => point.spend);
  const roiSeries = data.metaDaily.map((point) =>
    point.spend > 0 ? ((point.revenue - point.spend) / point.spend) * 100 : 0,
  );

  const roiValue =
    data.totals.roi === null ? "—" : `${(data.totals.roi * 100).toFixed(0)}%`;

  const roiSubtitle = !data.sources.meta
    ? "Meta não conectado"
    : data.totals.metaRevenue === null || data.totals.metaRevenue === 0
      ? "Sem receita registrada"
      : `Receita ${formatCurrency(data.totals.metaRevenue)}`;

  const rangeLabel = rangeDays === 1 ? "Hoje" : `Últimos ${rangeDays} dias`;
  const stageTotal = data.funnelStages.reduce(
    (total, stage) => total + (data.stageCounts[stage] ?? 0),
    0,
  );

  return (
    <div className="min-h-screen">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-[10px] font-bold text-white">
              W
            </div>
            <span className="text-sm font-semibold text-slate-900">WTG</span>
          </div>

          <div className="hidden items-center gap-1.5 text-xs text-slate-400 sm:flex">
            <span>Workspace</span>
            <span>/</span>
            <span className="font-medium text-slate-700">Dashboard</span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar conversa..."
                className="w-32 bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400 sm:w-44"
              />
            </div>
            <button
              type="button"
              aria-label="Notificações"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <Bell className="h-4 w-4" />
            </button>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              WT
            </div>
          </div>
        </header>

        <main id="top" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
              <p className="mt-1 text-xs text-slate-500">
                Números, funis e conversas do receptivo WhatsApp
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportCsv}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar
              </button>
              <button
                type="button"
                onClick={() => refresh()}
                disabled={refreshing}
                className="flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Atualizar
              </button>
            </div>
          </div>

          {refreshError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {refreshError}
            </div>
          )}

          {showWarnings && data.warnings.length > 0 && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="text-xs font-medium text-amber-800">Algumas fontes não responderam</p>
                <ul className="mt-1 space-y-0.5 text-[11px] text-amber-700/80">
                  {data.warnings.map((warning) => (
                    <li key={warning}>• {warning}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => setShowWarnings(false)}
                aria-label="Fechar avisos"
                className="rounded-lg p-1 text-amber-600/70 hover:text-amber-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500">Período</span>
            <div className="flex flex-wrap gap-1.5">
              {RANGE_OPTIONS.map((option) => {
                const active = rangeDays === option.days;
                return (
                  <button
                    key={option.days}
                    type="button"
                    onClick={() => changeRange(option.days)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-slate-400">Afeta gasto, ROI e conversas</span>
          </div>

          <section id="indicadores" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Números ativos"
              value={formatNumber(data.totals.activeNumbers)}
              subtitle="Somente números online"
              icon={Phone}
              tone="emerald"
            >
              <StackedBar
                segments={[{ label: "Online", value: data.totals.activeNumbers, className: "bg-emerald-500" }]}
              />
            </KpiCard>

            <KpiCard
              label="Gasto Meta Ads"
              value={data.totals.metaSpend === null ? "—" : formatCurrency(data.totals.metaSpend)}
              subtitle={data.sources.meta ? rangeLabel : "Meta não conectado"}
              icon={Wallet}
              tone="amber"
            >
              <Sparkline values={spendSeries} stroke="#f59e0b" />
            </KpiCard>

            <KpiCard
              label="ROI"
              value={roiValue}
              subtitle={roiSubtitle}
              icon={TrendingUp}
              tone="violet"
            >
              <Sparkline values={roiSeries} stroke="#8b5cf6" />
            </KpiCard>

            {data.funnelStages.map((stage, index) => {
              const count = data.stageCounts[stage] ?? 0;
              const pct = stageTotal > 0 ? Math.round((count / stageTotal) * 100) : 0;
              const meta = STAGE_META[index] ?? STAGE_META[0];

              return (
                <KpiCard
                  key={stage}
                  label={stage}
                  value={formatNumber(count)}
                  subtitle={
                    stageTotal > 0
                      ? `${pct}% dos ${formatNumber(stageTotal)} leads`
                      : "Sem leads nesta etapa"
                  }
                  icon={meta.icon}
                  tone={meta.tone}
                />
              );
            })}
          </section>

          <section
            id="conversas"
            className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Últimas conversas</h2>
                <p className="text-xs text-slate-500">
                  {conversations.length} de {data.recentConversations.length} conversas recentes
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setView("table")}
                    aria-label="Ver como tabela"
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      view === "table" ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Table className="h-3.5 w-3.5" />
                    Tabela
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("kanban")}
                    aria-label="Ver como kanban"
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      view === "kanban" ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Columns3 className="h-3.5 w-3.5" />
                    Kanban
                  </button>
                </div>

                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar lead..."
                    className="w-36 bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
                  />
                </div>

                <select
                  value={botFilter}
                  onChange={(event) => setBotFilter(event.target.value)}
                  aria-label="Filtrar por número"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition focus:border-slate-400"
                >
                  <option value="">Todos os números</option>
                  {data.numbers.map((num) => (
                    <option key={num.id} value={num.id}>
                      {num.name || num.phone || num.id}
                    </option>
                  ))}
                </select>

                <select
                  value={responsibleFilter}
                  onChange={(event) => setResponsibleFilter(event.target.value)}
                  aria-label="Filtrar por responsável"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition focus:border-slate-400"
                >
                  <option value="">Todos os responsáveis</option>
                  <option value={UNASSIGNED_FILTER}>Sem responsável</option>
                  {data.responsibleOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setTab("all")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === "all" ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Todas {data.recentConversations.length}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("unassigned")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === "unassigned" ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Sem responsável {unassignedCount}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("assigned")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === "assigned" ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Com responsável {assignedCount}
                </button>
              </div>
            </div>

            {assignmentError && (
              <div className="border-b border-rose-100 bg-rose-50 px-5 py-3 text-xs text-rose-700">
                {assignmentError}
              </div>
            )}

            {view === "table" && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Lead</th>
                    <th className="px-5 py-3 font-semibold">Responsável</th>
                    <th className="px-5 py-3 font-semibold">Etapa</th>
                    <th className="px-5 py-3 font-semibold">Última mensagem</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Último contato</th>
                    <th className="px-5 py-3 text-right font-semibold">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {conversations.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => openLead(lead)}
                      className={`cursor-pointer transition hover:bg-slate-50 ${
                        selectedLead?.id === lead.id ? "bg-sky-50/60" : ""
                      }`}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            suppressHydrationWarning
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600"
                          >
                            {initials(lead.name) || "?"}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800">{lead.name}</p>
                            <p className="truncate text-[11px] text-slate-400">{lead.phone ?? "—"}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3" onClick={(event) => event.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {assigningId === lead.id && (
                            <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                          )}
                          <select
                            value={lead.responsible ?? ""}
                            disabled={assigningId === lead.id}
                            onChange={(event) =>
                              assignResponsible(lead.id, event.target.value || null)
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none transition focus:border-slate-400 disabled:opacity-60"
                          >
                            <option value="">Sem responsável</option>
                            {data.responsibleOptions.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="px-5 py-3" onClick={(event) => event.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {stagingId === lead.id && (
                            <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                          )}
                          <select
                            value={lead.stage ?? ""}
                            disabled={stagingId === lead.id}
                            onChange={(event) => assignStage(lead.id, event.target.value || null)}
                            aria-label={`Etapa de ${lead.name}`}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none transition focus:border-slate-400 disabled:opacity-60"
                          >
                            <option value="">Sem etapa</option>
                            {data.funnelStages.map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="max-w-56 px-5 py-3">
                        <p className="truncate text-slate-600">
                          {lead.lastMessagePreview ?? "Sem mensagens"}
                        </p>
                      </td>

                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusTone(
                            lead.statusLabel,
                          )}`}
                        >
                          {lead.statusLabel}
                        </span>
                      </td>

                      <td className="px-5 py-3 text-slate-500">
                        <RelativeDate value={lead.lastActivityAt} />
                      </td>

                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openLead(lead);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          Abrir
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {conversations.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-14 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <Users className="h-6 w-6 text-slate-300" />
                          <p className="text-sm font-medium text-slate-500">Nenhuma conversa</p>
                          <p className="max-w-sm text-xs text-slate-400">
                            Ajuste a busca ou os filtros para encontrar conversas recentes.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            )}

            {view === "kanban" && (
              <KanbanBoard
                conversations={conversations}
                funnelStages={data.funnelStages}
                responsibleOptions={data.responsibleOptions}
                stagingId={stagingId}
                assigningId={assigningId}
                onStageChange={assignStage}
                onResponsibleChange={assignResponsible}
                onOpen={openLead}
              />
            )}

            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">
              <span>
                Mostrando {conversations.length} de {data.recentConversations.length}
              </span>
              <span className="flex items-center gap-1.5">
                <UserCheck className="h-3 w-3" />
                Responsável e etapa salvos no Supabase (eco na SendPulse)
              </span>
            </div>
          </section>
        </main>
      </div>

      {selectedLead && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button
            type="button"
            aria-label="Fechar painel"
            onClick={closeLead}
            className="absolute inset-0 cursor-default bg-slate-900/20 backdrop-blur-[2px]"
          />
          <div className="relative flex h-full">
            {/* Sidebar de Anotações — abre junto com a conversa */}
            <NotePanel contactId={selectedLead.id} leadName={selectedLead.name} />
            <LeadDetailPanel
              detail={detail}
              loading={detailLoading}
              error={detailError}
              onClose={closeLead}
            />
          </div>
        </div>
      )}
    </div>
  );
}
