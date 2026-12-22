import { NextResponse } from "next/server";
import { getLeadDetailData } from "@/lib/dashboard";
import { errorResponse } from "@/lib/errors";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ contactId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { contactId } = await context.params;

  try {
    return NextResponse.json(await getLeadDetailData(contactId));
  } catch (error) {
    const { payload, status } = errorResponse(error);
    return NextResponse.json(payload, { status });
  }
}
