import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { getFlowLeads } from "@/lib/sendpulse/service";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ flowId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const { flowId } = await context.params;
  const url = new URL(request.url);
  const botId = url.searchParams.get("botId");
  const flowName = url.searchParams.get("name") ?? undefined;
  const botName = url.searchParams.get("botName") ?? undefined;

  if (!botId) {
    return NextResponse.json(
      { error: { source: "app", message: "botId é obrigatório" } },
      { status: 400 },
    );
  }

  try {
    const leads = await getFlowLeads({ botId, flowId, flowName, botName });
    return NextResponse.json({ leads });
  } catch (error) {
    const { payload, status } = errorResponse(error);
    return NextResponse.json(payload, { status });
  }
}
