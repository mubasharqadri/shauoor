import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { missions, cities, missionResults, missionAssignments } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler() {
  await ensureSeeded();
  const rows = await db
    .select({
      id: missions.id,
      title: missions.title,
      missionType: missions.missionType,
      customType: missions.customType,
      urgency: missions.urgency,
      status: missions.status,
      missionDate: missions.missionDate,
      dueDate: missions.dueDate,
      areaText: missions.areaText,
      maxHelpers: missions.maxHelpers,
      description: missions.description,
      cityName: cities.name,
    })
    .from(missions)
    .leftJoin(cities, eq(missions.cityId, cities.id))
    .where(eq(missions.shareOnWebsite, true))
    .orderBy(desc(missions.id))
    .limit(100);

  // Counts are aggregated per mission in the database (two tiny queries)
  // instead of loading every assignment and result row.
  const [helperCounts, resultCounts] = await Promise.all([
    db
      .select({
        missionId: missionAssignments.missionId,
        total: sql<string>`count(*)`,
      })
      .from(missionAssignments)
      .groupBy(missionAssignments.missionId),
    db
      .select({
        missionId: missionResults.missionId,
        total: sql<string>`count(*)`,
      })
      .from(missionResults)
      .where(eq(missionResults.shareOnWebsite, true))
      .groupBy(missionResults.missionId),
  ]);

  const helpersMap = new Map(
    helperCounts.map((row) => [row.missionId, Number(row.total)])
  );
  const resultsMap = new Map(
    resultCounts.map((row) => [row.missionId, Number(row.total)])
  );

  const enriched = rows.map((mission) => ({
    ...mission,
    helpersCount: helpersMap.get(mission.id) ?? 0,
    resultsCount: resultsMap.get(mission.id) ?? 0,
  }));

  return NextResponse.json({ missions: enriched });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load missions.");
