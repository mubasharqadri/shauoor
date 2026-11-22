import { NextResponse } from "next/server";
import { db } from "@/db";
import { campaigns, leads } from "@/db/schema";
import { requireAccess } from "@/lib/access";

export async function GET() {
  const auth = await requireAccess("crm_reports", "view");
  if ("error" in auth) return auth.error;

  const [allCamps, allLeads] = await Promise.all([
    db.select().from(campaigns),
    db.select().from(leads),
  ]);

  const stages = ["New", "Contacted", "Qualified", "Converted", "Lost"];
  const pipeline = stages.map((stage) => ({
    stage,
    count: allLeads.filter((l) => l.stage === stage).length,
  }));

  const converted = allLeads.filter((l) => l.stage === "Converted").length;
  const conversionRate =
    allLeads.length > 0 ? Math.round((converted / allLeads.length) * 100) : 0;

  const totalTarget = allCamps.reduce((s, c) => s + Number(c.targetAmount || 0), 0);
  const totalRaised = allCamps.reduce((s, c) => s + Number(c.raisedAmount || 0), 0);

  return NextResponse.json({
    pipeline,
    campaigns: allCamps,
    summary: {
      totalLeads: allLeads.length,
      converted,
      conversionRate,
      totalTarget,
      totalRaised,
    },
  });
}
