import { createClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";
import { errorMessage } from "@/lib/errors";
import type { Lead } from "@/lib/types";
import type { Database } from "@/lib/database/types";

let _client: ReturnType<typeof createClient<Database>> | null = null;

export function getSupabase() {
  if (_client) return _client;

  const env = getEnv();

  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error("SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY não configurados");
  }

  _client = createClient<Database>(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false },
  });

  return _client;
}

export function supabaseConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

export interface AssignmentValues {
  responsible?: string | null;
  stage?: string | null;
  name?: string | null;
  phone?: string | null;
}

/**
 * Salva (ou limpa) campos de um lead no Supabase.
 * O upsert com merge atualiza apenas as colunas enviadas — salvar o
 * responsável não apaga a etapa já registrada, e vice-versa.
 * Retorna null em caso de sucesso ou a mensagem de erro.
 */
export async function saveAssignment(
  contactId: string,
  values: AssignmentValues,
): Promise<string | null> {
  if (!supabaseConfigured()) return "Supabase não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)";

  try {
    const client = getSupabase();
    const { error } = await client.from("lead_assignments").upsert(
      {
        contact_id: contactId,
        ...values,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "contact_id" },
    );

    return error ? error.message : null;
  } catch (error) {
    return errorMessage(error);
  }
}

/**
 * Sobrepõe nos leads os valores salvos no Supabase (responsável/etapa).
 * O Supabase prevalece porque é gravado em toda atribuição do dashboard;
 * a SendPulse é o eco best-effort, que pode estar desatualizada enquanto
 * as variáveis `responsavel`/`etapa_funil` não existirem na conta.
 */
export async function applySupabaseAssignments(
  leads: Lead[],
): Promise<{ leads: Lead[]; warning: string | null }> {
  if (!supabaseConfigured() || leads.length === 0) {
    return { leads, warning: null };
  }

  try {
    const client = getSupabase();
    const { data, error } = await client
      .from("lead_assignments")
      .select("contact_id, responsible, stage")
      .in("contact_id", leads.map((lead) => lead.id));

    if (error) {
      return { leads, warning: `Supabase: ${error.message}` };
    }

    const byContact = new Map<string, { responsible: string | null; stage: string | null }>();

    for (const row of data ?? []) {
      byContact.set(row.contact_id, {
        responsible: row.responsible ?? null,
        stage: row.stage ?? null,
      });
    }

    const merged = leads.map((lead) => {
      const saved = byContact.get(lead.id);
      if (!saved) return lead;

      return {
        ...lead,
        responsible: saved.responsible,
        stage: saved.stage,
      };
    });

    return { leads: merged, warning: null };
  } catch (error) {
    return { leads, warning: `Supabase: ${errorMessage(error)}` };
  }
}

/** Notas de anotação por contato (CRM simples). */
export interface LeadNote {
  id: string;
  contactId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** Mapeia uma linha de lead_notes para o formato camelCase da UI. */
function toNote(row: Database["public"]["Tables"]["lead_notes"]["Row"]): LeadNote {
  return {
    id: row.id,
    contactId: row.contact_id,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Busca as anotações de um contato (mais recentes primeiro).
 * Falha não derruba o painel: devolve erro para exibir no local certo.
 */
export async function getNotes(
  contactId: string,
): Promise<{ notes: LeadNote[]; error: string | null }> {
  if (!supabaseConfigured()) {
    return { notes: [], error: "Supabase não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)" };
  }

  try {
    const client = getSupabase();
    const { data, error } = await client
      .from("lead_notes")
      .select("id, contact_id, body, created_at, updated_at")
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false });

    if (error) {
      return { notes: [], error: error.message };
    }

    return { notes: (data ?? []).map(toNote), error: null };
  } catch (error) {
    return { notes: [], error: errorMessage(error) };
  }
}

/** Adiciona uma anotação ao contato. Retorna a nota criada ou o erro. */
export async function addNote(
  contactId: string,
  body: string,
): Promise<{ note: LeadNote | null; error: string | null }> {
  if (!supabaseConfigured()) {
    return { note: null, error: "Supabase não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)" };
  }

  try {
    const client = getSupabase();
    const { data, error } = await client
      .from("lead_notes")
      .insert({ contact_id: contactId, body })
      .select("id, contact_id, body, created_at, updated_at")
      .single();

    if (error || !data) {
      return { note: null, error: error ? error.message : "Resposta vazia do Supabase" };
    }

    return { note: toNote(data), error: null };
  } catch (error) {
    return { note: null, error: errorMessage(error) };
  }
}

/** Exclui uma anotação (escopo: contato + id da nota). Retorna erro ou null. */
export async function deleteNote(contactId: string, noteId: string): Promise<string | null> {
  if (!supabaseConfigured()) return "Supabase não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)";

  try {
    const client = getSupabase();
    const { error } = await client
      .from("lead_notes")
      .delete()
      .eq("id", noteId)
      .eq("contact_id", contactId);

    return error ? error.message : null;
  } catch (error) {
    return errorMessage(error);
  }
}