import { NextResponse } from "next/server";
import { addNote, getNotes } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ contactId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { contactId } = await context.params;
  const { notes, error } = await getNotes(contactId);

  if (error) {
    return NextResponse.json(
      { error: { source: "supabase", message: error } },
      { status: 502 },
    );
  }

  return NextResponse.json({ notes });
}

export async function POST(request: Request, context: RouteContext) {
  const { contactId } = await context.params;

  let body: { body?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { source: "app", message: "Corpo inválido" } },
      { status: 400 },
    );
  }

  const text = typeof body.body === "string" ? body.body.trim() : "";

  if (!text) {
    return NextResponse.json(
      { error: { source: "app", message: "A anotação não pode ser vazia" } },
      { status: 400 },
    );
  }

  if (text.length > 5000) {
    return NextResponse.json(
      { error: { source: "app", message: "A anotação não pode passar de 5000 caracteres" } },
      { status: 400 },
    );
  }

  const { note, error } = await addNote(contactId, text);

  if (error || !note) {
    return NextResponse.json(
      { error: { source: "supabase", message: error ?? "Falha ao salvar a anotação" } },
      { status: 502 },
    );
  }

  return NextResponse.json({ note });
}
