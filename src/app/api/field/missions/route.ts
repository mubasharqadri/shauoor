import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  missions,
  missionAssignments,
  missionResults,
  missionTypesCustom,
  volunteers,
  cities,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { desc, eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("missions", "view");
  if ("error" in auth) return auth.error;

  const q = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();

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
      countryId: missions.countryId,
      provinceId: missions.provinceId,
      districtId: missions.districtId,
      cityId: missions.cityId,
      cityName: cities.name,
      areaText: missions.areaText,
      areaOther: missions.areaOther,
      maxHelpers: missions.maxHelpers,
      shareOnWebsite: missions.shareOnWebsite,
      description: missions.description,
      notes: missions.notes,
      createdBy: missions.createdBy,
    })
    .from(missions)
    .leftJoin(cities, eq(missions.cityId, cities.id))
    .orderBy(desc(missions.id));

  const assigns = await db
    .select({
      id: missionAssignments.id,
      missionId: missionAssignments.missionId,
      volunteerId: missionAssignments.volunteerId,
      volunteerName: volunteers.fullName,
      volunteerType: volunteers.volunteerType,
      phone: volunteers.phone,
      note: missionAssignments.note,
      joinedViaPublic: missionAssignments.joinedViaPublic,
      status: missionAssignments.status,
    })
    .from(missionAssignments)
    .innerJoin(volunteers, eq(missionAssignments.volunteerId, volunteers.id));

  const results = await db
    .select({
      id: missionResults.id,
      missionId: missionResults.missionId,
      volunteerName: volunteers.fullName,
      outcome: missionResults.outcome,
      feedback: missionResults.feedback,
      location: missionResults.location,
      mediaUrls: missionResults.mediaUrls,
      shareOnWebsite: missionResults.shareOnWebsite,
      submittedAt: missionResults.submittedAt,
    })
    .from(missionResults)
    .innerJoin(volunteers, eq(missionResults.volunteerId, volunteers.id));

  const customTypes = await db.select().from(missionTypesCustom);

  let enriched = rows.map((m) => ({
    ...m,
    assignments: assigns.filter((a) => a.missionId === m.id),
    results: results.filter((r) => r.missionId === m.id),
  }));

  if (q) {
    enriched = enriched.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.missionType.toLowerCase().includes(q) ||
        (m.cityName || "").toLowerCase().includes(q) ||
        m.status.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ rows: enriched, customTypes });
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("missions", "create");
  if ("error" in auth) return auth.error;

  try {
    const b = await req.json();

    if (b.customType && b.confirmCustomType) {
      await db
        .insert(missionTypesCustom)
        .values({
          name: String(b.customType).trim(),
          proposedBy: auth.user.fullName,
          confirmed: true,
        })
        .onConflictDoNothing();
    }

    const [created] = await db
      .insert(missions)
      .values({
        title: b.title,
        missionType: b.missionType || "Relief",
        customType: b.customType || "",
        urgency: b.urgency || "High",
        status: b.status || "Active",
        missionDate: b.missionDate || new Date().toISOString().slice(0, 10),
        dueDate: b.dueDate || "",
        countryId: b.countryId ? Number(b.countryId) : null,
        provinceId: b.provinceId ? Number(b.provinceId) : null,
        districtId: b.districtId ? Number(b.districtId) : null,
        cityId: b.cityId ? Number(b.cityId) : null,
        areaText: b.areaText || "",
        areaOther: b.areaOther || "",
        maxHelpers: Number(b.maxHelpers || 10),
        shareOnWebsite: Boolean(b.shareOnWebsite ?? true),
        description: b.description || "",
        notes: b.notes || "",
        createdBy: auth.user.fullName,
      })
      .returning();

    if (Array.isArray(b.volunteerIds)) {
      for (const vid of b.volunteerIds) {
        await db.insert(missionAssignments).values({
          missionId: created.id,
          volunteerId: Number(vid),
          note: b.assignmentNote || "",
          status: "Assigned",
        });
      }
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "missions",
      action: "create",
      recordId: String(created.id),
      summary: `Created Field Mission: ${created.title}`,
    });

    return NextResponse.json({ row: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create mission";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
