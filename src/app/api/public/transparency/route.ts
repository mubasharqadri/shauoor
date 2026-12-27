import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/db/seed";
import { computeFinancials } from "@/lib/financials";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler(req: NextRequest) {
  await ensureSeeded();
  const yearParam = new URL(req.url).searchParams.get("year") || "all";
  const fromDate = yearParam !== "all" ? `${yearParam}-01-01` : undefined;
  const toDate = yearParam !== "all" ? `${yearParam}-12-31` : undefined;

  const financials = await computeFinancials(fromDate, toDate);
  return NextResponse.json({
    year: yearParam,
    incomeAndExpenditure: financials.incomeAndExpenditure,
    balanceSheet: financials.balanceSheet,
  });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load transparency data.");
