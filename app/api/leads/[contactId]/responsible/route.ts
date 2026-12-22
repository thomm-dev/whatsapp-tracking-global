import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { errorMessage } from "@/lib/errors";
import { getContactSnapshot, setContactResponsible } from "@/lib/sendpulse/service";
import { saveAssignment } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ contactId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { contactId } = await context.params;
  const env = getEnv();

  let body: { responsible?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { source: "app", message: "Corpo inválido" } },
      { status: 400 },
    );
  }

  const responsible =
    typeof body.responsible === "string" && body.responsible.trim()
      ? body.responsible.trim()
      : null;

  if (responsible && env.responsibleOptions.length > 0 && !env.responsibleOptions.includes(responsible)) {
    return NextResponse.json(
      {
        error: {
          source: "app",
          message: `Responsável inválido. Opções: ${env.responsibleOptions.join(", ")}`,
        },
      },
      { status: 400 },
    );
  }

  // 1) Supabase — gravação autoritativa do dashboard (funciona mesmo sem
  //    as variáveis existirem na SendPulse).
  const snapshot = await getContactSnapshot(contactId);
  const supabaseError = await saveAssignment(contactId, {
    responsible,
    name: snapshot.name,
    phone: snapshot.phone,
  });

  if (supabaseError) {
    return NextResponse.json(
      {
        error: {
          source: "app",
          message: `Falha ao salvar no Supabase: ${supabaseError}`,
        },
      },
      { status: 502 },
    );
  }

  // 2) SendPulse — eco best-effort para manter o dado visível no CRM.
  const warnings: string[] = [];

  try {
    await setContactResponsible(contactId, responsible);
  } catch (error) {
    warnings.push(`SendPulse: ${errorMessage(error)}`);
  }

  return NextResponse.json({ ok: true, responsible, warnings });
}
