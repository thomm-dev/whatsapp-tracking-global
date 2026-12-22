import { NextResponse } from "next/server";
import { deleteNote } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ contactId: string; noteId: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { contactId, noteId } = await context.params;

  // O escopo é contato + nota: um id de nota de outro contato não remove nada.
  const error = await deleteNote(contactId, noteId);

  if (error) {
    return NextResponse.json(
      { error: { source: "supabase", message: error } },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
