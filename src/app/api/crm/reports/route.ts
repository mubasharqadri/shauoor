import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { campaigns, leads } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { sql } from "drizzle-orm";
import {
  buildListResult,
  containsSearch,
  orderByColumn,
  pageWindow,
  parseListParams,
} from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

const PIPELINE_STAGES = ["New", "Contacted", "Qualified", "Converted", "Lost"] as const;

/**
 * CRM analytics: lead funnel + campaign performance.
 *
 * Everything is aggregated in PostgreSQL (group by stage, sum of target/raised)
 * and the campaign table is server-paginated, so the page cost stays constant
 * as leads and campaigns accumulate.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAccess("crm_reports", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["id", "name", "type", "status", "targetAmount", "raisedAmount"],
      defaultSort: "id",
      defaultDir: "desc",
    });
    const { limit, offset } = pageWindow(params);

    const campaignWhere = containsSearch(params.q, [
      campaigns.name,
      campaigns.type,
      campaigns.status,
    ]);

    const sortColumn =
      params.sortKey === "name"
        ? campaigns.name
        : params.sortKey === "type"
          ? campaigns.type
          : params.sortKey === "status"
            ? campaigns.status
            : params.sortKey === "targetAmount"
              ? campaigns.targetAmount
              : params.sortKey === "raisedAmount"
                ? campaigns.raisedAmount
                : campaigns.id;

    const [stageRows, campaignRows, campaignTotals, campaignTotalsAll] = await Promise.all([
      db
        .select({ stage: leads.stage, value: sql<string>`count(*)` })
        .from(leads)
        .groupBy(leads.stage),
      db
        .select({
          id: campaigns.id,
          name: campaigns.name,
          type: campaigns.type,
          status: campaigns.status,
          targetAmount: campaigns.targetAmount,
          raisedAmount: campaigns.raisedAmount,
        })
        .from(campaigns)
        .where(campaignWhere)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db.select({ value: sql<string>`count(*)` }).from(campaigns).where(campaignWhere),
      db
        .select({
          target: sql<string>`coalesce(sum(${campaigns.targetAmount}), 0)`,
          raised: sql<string>`coalesce(sum(${campaigns.raisedAmount}), 0)`,
        })
        .from(campaigns),
    ]);

    const countByStage = new Map<string, number>();
    let totalLeads = 0;
    let converted = 0;
    for (const row of stageRows) {
      const value = Number(row.value ?? 0);
      countByStage.set(row.stage, value);
      totalLeads += value;
      if (row.stage === "Converted") converted = value;
    }

    const pipeline = PIPELINE_STAGES.map((stage) => ({
      stage,
      count: countByStage.get(stage) ?? 0,
    }));

    const list = buildListResult(
      campaignRows,
      Number(campaignTotals[0]?.value ?? 0),
      params
    );

    return NextResponse.json({
      ...list,
      rows: list.rows,
      pipeline,
      summary: {
        totalLeads,
        converted,
        conversionRate: totalLeads > 0 ? Math.round((converted / totalLeads) * 100) : 0,
        totalTarget: Number(campaignTotalsAll[0]?.target ?? 0),
        totalRaised: Number(campaignTotalsAll[0]?.raised ?? 0),
      },
      stageOrder: [...PIPELINE_STAGES],
    });
  } catch (err) {
    console.error("GET crm reports error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to build CRM report.") },
      { status: 500 }
    );
  }
}
