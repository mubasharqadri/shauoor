import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { areas } from "@/db/schema";
import { getSessionUser, requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { count, eq } from "drizzle-orm";
import {
  buildListResult,
  combine,
  containsSearch,
  orderByColumn,
  pageWindow,
  parseListParams,
  exactFilter,
} from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";
import { attachParentName, importGeoRequest } from "@/lib/geo-import";

/** Paginated area list, optionally narrowed to one city (`?cityId=`). */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 50,
      allowedSorts: ["id", "name", "cityId"],
      defaultSort: "name",
      defaultDir: "asc",
    });
    const cityId = Number(url.searchParams.get("cityId"));

    const where = combine([
      containsSearch(params.q, [areas.name]),
      Number.isFinite(cityId) && cityId > 0
        ? exactFilter(areas.cityId, String(cityId))
        : undefined,
    ]);

    const sortColumn =
      params.sortKey === "name"
        ? areas.name
        : params.sortKey === "cityId"
          ? areas.cityId
          : areas.id;
    const { limit, offset } = pageWindow(params);

    const [rows, totals] = await Promise.all([
      db
        .select()
        .from(areas)
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db.select({ value: count() }).from(areas).where(where),
    ]);

    // Show the city name next to each area instead of “City #1”.
    const enriched = await attachParentName("areas", rows);

    return NextResponse.json(
      buildListResult(enriched, Number(totals[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET areas error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch areas.") },
      { status: 500 }
    );
  }
}

// Allow inline area creation by users who have donors/donees/setup create rights
export async function POST(req: NextRequest) {
  // CSV import: area rows referencing their city by id or name.
  const imported = await importGeoRequest(req.clone(), "areas");
  if (imported) return imported;

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.name || !body.cityId) {
    return NextResponse.json({ error: "Area name and City are required." }, { status: 400 });
  }
  const [created] = await db
    .insert(areas)
    .values({ name: String(body.name).trim(), cityId: Number(body.cityId) })
    .returning();

  await logAudit({
    userId: user.userId,
    userName: user.fullName,
    module: "setup",
    action: "create",
    recordId: String(created.id),
    summary: `Created Area: ${created.name}`,
    changes: diffRows(null, created as unknown as Record<string, unknown>),
  });
  return NextResponse.json({ row: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAccess("setup", "delete");
  if ("error" in auth) return auth.error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (id) {
    await db.delete(areas).where(eq(areas.id, id));
  }
  return NextResponse.json({ ok: true });
}
