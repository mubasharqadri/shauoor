import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { missions, cities, missionResults, missionAssignments } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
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
    .orderBy(desc(missions.id));

  const assigns = await db.select().from(missionAssignments);
  const results = await db
    .select()
    .from(missionResults)
    .where(eq(missionResults.shareOnWebsite, true));

  const enriched = rows.map((m) => ({
    ...m,
    helpersCount: assigns.filter((a) => a.missionId === m.id).length,
    resultsCount: results.filter((r) => r.missionId === m.id).length,
  }));

  return NextResponse.json({ missions: enriched });
}
