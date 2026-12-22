import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { errorMessage } from "@/lib/errors";
import { getContactSnapshot, setContactStage } from "@/lib/sendpulse/service";
import { saveAssignment } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ contactId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { contactId } = await context.params;
  const env = getEnv();

  let body: { stage?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { source: "app", message: "Corpo inválido" } },
      { status: 400 },
    );
  }

  const stage =
    typeof body.stage === "string" && body.stage.trim() ? body.stage.trim() : null;

  if (stage && env.funnelStages.length > 0 && !env.funnelStages.includes(stage)) {
    return NextResponse.json(
      {
        error: {
          source: "app",
          message: `Etapa inválida. Opções: ${env.funnelStages.join(", ")}`,
        },
      },
      { status: 400 },
    );
  }

  // 1) Supabase — gravação autoritativa do dashboard (funciona mesmo sem
  //    as variáveis existirem na SendPulse).
  const snapshot = await getContactSnapshot(contactId);
  const supabaseError = await saveAssignment(contactId, {
    stage,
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
    await setContactStage(contactId, stage);
  } catch (error) {
    warnings.push(`SendPulse: ${errorMessage(error)}`);
  }

  return NextResponse.json({ ok: true, stage, warnings });
}
