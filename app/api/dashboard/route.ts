import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/dashboard";
import { errorResponse } from "@/lib/errors";
import type { DateRange } from "@/lib/meta/service";

export const dynamic = "force-dynamic";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseRange(from: string | null, to: string | null): DateRange | undefined {
  if (from && to && ISO_DATE.test(from) && ISO_DATE.test(to) && from <= to) {
    return { from, to };
  }
  return undefined;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams.get("from"), searchParams.get("to"));

    return NextResponse.json(await getDashboardData(range));
  } catch (error) {
    const { payload, status } = errorResponse(error);
    return NextResponse.json(payload, { status });
  }
}
