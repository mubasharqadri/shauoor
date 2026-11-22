import { NextRequest, NextResponse } from "next/server";
import { requireAccess } from "@/lib/access";
import { computeFinancials } from "@/lib/financials";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("analytical", "view");
  if ("error" in auth) return auth.error;

  const url = new URL(req.url);
  const fromDate = url.searchParams.get("from") || undefined;
  const toDate = url.searchParams.get("to") || undefined;

  const data = await computeFinancials(fromDate, toDate);
  return NextResponse.json({
    fromDate: data.fromDate,
    toDate: data.toDate,
    analytical: data.analytical,
  });
}
