"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  NotebookPen,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import { RelativeDate } from "@/components/relative-date";
import { errorMessage } from "@/lib/errors";

export interface NoteItem {
  id: string;
  contactId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

interface NotePanelProps {
  /** Contato cujas anotações serão exibidas. */
  contactId: string;
  leadName: string | null;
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

/**
 * Sidebar de Anotações do cliente — abre ao lado do painel de conversa.
 * Cada anotação é uma nota separada (com data), guardada no Supabase.
 */
export default function NotePanel({ contactId, leadName }: NotePanelProps) {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadNotes = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/leads/${encodeURIComponent(id)}/notes`, {
        cache: "no-store",
      });
      const result = await readJson<{ notes: NoteItem[] }>(response);
      setNotes(result.notes);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setDraft("");
    void loadNotes(contactId);
  }, [contactId, loadNotes]);

  async function handleAdd() {
    const body = draft.trim();
    if (!body || saving) return;

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/leads/${encodeURIComponent(contactId)}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
        cache: "no-store",
      });
      const result = await readJson<{ note: NoteItem }>(response);

      setNotes((current) => [result.note, ...current]);
      setDraft("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(noteId: string) {
    if (deletingId) return;

    setDeletingId(noteId);
    setError(null);

    try {
      const response = await fetch(
        `/api/leads/${encodeURIComponent(contactId)}/notes/${encodeURIComponent(noteId)}`,
        { method: "DELETE", cache: "no-store" },
      );
      await readJson<{ ok: boolean }>(response);
      setNotes((current) => current.filter((note) => note.id !== noteId));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <aside className="relative z-20 hidden h-full w-[340px] shrink-0 flex-col border-r border-slate-200 bg-white shadow-[8px_0_24px_rgba(15,23,42,0.06)] md:flex">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50">
            <NotebookPen className="h-4 w-4 text-amber-600" />
          </span>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-slate-400">Cliente</p>
            <h2 className="max-w-56 truncate text-sm font-semibold text-slate-900">
              {leadName ?? "Carregando..."}
            </h2>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
          {notes.length}
        </span>
      </header>

      {loading && (
        <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Carregando anotações...
        </div>
      )}

      {!loading && error && (
        <div className="m-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
              <StickyNote className="h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">Nenhuma anotação</p>
              <p className="max-w-xs text-xs leading-5 text-slate-400">
                Registre observações sobre este cliente — elas ficam salvas aqui para toda a equipe.
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <article
                key={note.id}
                className="group rounded-xl border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-700">
                    {note.body}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleDelete(note.id)}
                    disabled={deletingId === note.id}
                    aria-label="Excluir anotação"
                    className="shrink-0 rounded-lg p-1.5 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 focus:opacity-100 group-hover:opacity-100 disabled:opacity-100"
                  >
                    {deletingId === note.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-[10px] text-slate-400">
                  <RelativeDate value={note.createdAt} />
                </p>
              </article>
            ))
          )}
        </div>
      )}

      <div className="border-t border-slate-100 p-4">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // Ctrl/Cmd+Enter salva rápido
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              void handleAdd();
            }
          }}
          placeholder="Escreva uma anotação sobre este cliente... (Ctrl+Enter para salvar)"
          rows={3}
          className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400"
        />
        <button
          type="button"
          onClick={() => void handleAdd()}
          disabled={saving || !draft.trim()}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Adicionar anotação
        </button>
      </div>
    </aside>
  );
}
