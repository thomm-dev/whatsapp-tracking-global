"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Megaphone,
  MessageCircle,
  Tag,
  UserCheck,
  X,
} from "lucide-react";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import type { LeadDetail, TrackingEntry } from "@/lib/types";

type Tab = "conversation" | "meta" | "trackings" | "data";

interface LeadDetailPanelProps {
  detail: LeadDetail | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}

const tabs: Array<{ id: Tab; label: string; icon: typeof MessageCircle }> = [
  { id: "conversation", label: "Conversa", icon: MessageCircle },
  { id: "meta", label: "Meta", icon: Megaphone },
  { id: "trackings", label: "Trackings", icon: Activity },
  { id: "data", label: "Dados", icon: BarChart3 },
];

const sourceLabels: Record<TrackingEntry["source"], string> = {
  sendpulse: "SendPulse",
  meta: "Meta Ads",
  lp: "LP",
};

function EmptyState({ icon: Icon, title, text }: { icon: typeof AlertCircle; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <Icon className="h-6 w-6 text-slate-300" />
      <p className="text-sm font-medium text-slate-600">{title}</p>
      <p className="max-w-xs text-xs leading-5 text-slate-400">{text}</p>
    </div>
  );
}

export default function LeadDetailPanel({ detail, loading, error, onClose }: LeadDetailPanelProps) {
  const [tab, setTab] = useState<Tab>("conversation");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Com a cronologia correta, a mensagem mais recente fica no final:
  // rola para o baixo ao abrir a conversa.
  useEffect(() => {
    if (tab === "conversation" && detail) {
      const node = scrollRef.current;
      if (node) node.scrollTop = node.scrollHeight;
    }
  }, [tab, detail]);

  return (
    <aside className="relative z-20 flex h-full w-full shrink-0 flex-col border-l border-slate-200 bg-white shadow-[-8px_0_24px_rgba(15,23,42,0.06)] md:max-w-[520px]">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Voltar para a lista"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-slate-400">Lead</p>
            <h2 className="text-sm font-semibold text-slate-900">
              {detail?.lead.name ?? "Carregando..."}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do lead"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading && (
        <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
          Carregando conversa e trackings...
        </div>
      )}

      {!loading && error && (
        <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!loading && !error && !detail && (
        <EmptyState
          icon={AlertCircle}
          title="Selecione um lead"
          text="Clique em uma conversa para ver os detalhes."
        />
      )}

      {!loading && detail && (
        <>
          <div className="border-b border-slate-100 px-5 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              {detail.lead.phone && <span>{detail.lead.phone}</span>}
              <span className="text-slate-300">•</span>
              <span>{detail.lead.statusLabel}</span>
              {detail.lead.responsible && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="flex items-center gap-1 text-slate-700">
                    <UserCheck className="h-3 w-3" />
                    {detail.lead.responsible}
                  </span>
                </>
              )}
              {detail.lead.lastActivityAt && (
                <>
                  <span className="text-slate-300">•</span>
                  <span>{formatDate(detail.lead.lastActivityAt)}</span>
                </>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {detail.tags.length === 0 ? (
                <span className="text-xs text-slate-400">Sem tags</span>
              ) : (
                detail.tags.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-full border border-violet-100 bg-violet-50 px-2 py-0.5 text-[10px] text-violet-700"
                  >
                    <Tag className="h-3 w-3" />
                    {tag}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="flex gap-1 border-b border-slate-100 px-4">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-medium transition ${
                    active
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5">
            {tab === "conversation" && (
              <div className="space-y-3">
                {detail.conversation.length === 0 ? (
                  <EmptyState
                    icon={MessageCircle}
                    title="Sem mensagens"
                    text="Nenhuma mensagem foi encontrada para este contato."
                  />
                ) : (
                  detail.conversation.map((message) => {
                    const inbound = message.direction === "in";
                    return (
                      <div key={message.id} className={`flex ${inbound ? "justify-start" : "justify-end"}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-5 shadow-[0_1px_1px_rgba(11,20,26,0.08)] ${
                            inbound
                              // WhatsApp: recebida branca com rabinho à esquerda
                              ? "rounded-bl-[4px] bg-white text-[#111b21]"
                              // WhatsApp: enviada verde claro com rabinho à direita
                              : "rounded-br-[4px] bg-[#d9fdd3] text-[#111b21]"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{message.text}</p>
                          <p className="mt-1 text-right text-[10px] text-[#667781]">
                            {formatDate(message.createdAt)} · {message.type}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === "meta" && (
              <div className="space-y-4">
                {!detail.meta.configured ? (
                  <EmptyState
                    icon={Megaphone}
                    title="Meta Ads não conectado"
                    text="Configure META_ACCESS_TOKEN e META_AD_ACCOUNT_ID para ver campanhas vinculadas."
                  />
                ) : detail.meta.error ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-700">
                    {detail.meta.error}
                  </div>
                ) : detail.meta.matchedCampaigns.length === 0 ? (
                  <EmptyState
                    icon={Megaphone}
                    title="Nenhuma campanha vinculada"
                    text={`Nenhuma campanha entre as ${detail.meta.totalCampaigns} consultadas corresponde aos dados deste lead.`}
                  />
                ) : (
                  detail.meta.matchedCampaigns.map((campaign) => (
                    <div key={campaign.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm font-medium text-slate-900">{campaign.name}</p>
                      <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-slate-400">Investimento</p>
                          <p className="mt-0.5 text-slate-700">{formatCurrency(campaign.spend)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Leads</p>
                          <p className="mt-0.5 text-slate-700">{formatNumber(campaign.leads)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">CPL</p>
                          <p className="mt-0.5 text-slate-700">
                            {campaign.cpl === null ? "—" : formatCurrency(campaign.cpl)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-400">Cliques</p>
                          <p className="mt-0.5 text-slate-700">{formatNumber(campaign.clicks)}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "trackings" && (
              <div className="space-y-2">
                {detail.trackings.length === 0 ? (
                  <EmptyState
                    icon={Activity}
                    title="Sem trackings"
                    text="Nenhuma variável, tag ou dado de LP foi encontrado para este lead."
                  />
                ) : (
                  detail.trackings.map((entry, index) => (
                    <div
                      key={`${entry.source}-${entry.key}-${index}`}
                      className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-700">{entry.key}</p>
                        <p className="mt-0.5 break-all text-[11px] text-slate-400">{entry.value}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                        {sourceLabels[entry.source]}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "data" && (
              <div className="space-y-2">
                {Object.entries(detail.lead.variables).length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="Sem variáveis"
                    text="Este contato ainda não possui variáveis customizadas na SendPulse."
                  />
                ) : (
                  Object.entries(detail.lead.variables).map(([key, value]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-4 border-b border-slate-100 py-2 text-xs"
                    >
                      <span className="text-slate-400">{key}</span>
                      <span className="text-right text-slate-700">{String(value)}</span>
                    </div>
                  ))
                )}

                {!detail.lp.configured && (
                  <p className="pt-4 text-[11px] leading-5 text-slate-400">
                    Dados de LP: fonte ainda não definida. Configure LP_API_URL quando tiver a API.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
