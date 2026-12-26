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
import { asc, count, eq, inArray } from "drizzle-orm";
import {
  buildListResult,
  combine,
  containsSearch,
  exactFilter,
  orderByColumn,
  pageWindow,
  parseListParams,
} from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("missions", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["id", "title", "missionDate", "dueDate", "status", "urgency"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status", "urgency", "missionType"],
    });

    const where = combine([
      containsSearch(params.q, [
        missions.title,
        missions.missionType,
        missions.customType,
        missions.status,
        missions.urgency,
        cities.name,
        missions.areaText,
      ]),
      params.filters.status ? exactFilter(missions.status, params.filters.status) : undefined,
      params.filters.urgency
        ? exactFilter(missions.urgency, params.filters.urgency)
        : undefined,
      params.filters.missionType
        ? exactFilter(missions.missionType, params.filters.missionType)
        : undefined,
    ]);

    const sortColumn =
      params.sortKey === "title"
        ? missions.title
        : params.sortKey === "missionDate"
          ? missions.missionDate
          : params.sortKey === "dueDate"
            ? missions.dueDate
            : params.sortKey === "status"
              ? missions.status
              : params.sortKey === "urgency"
                ? missions.urgency
                : missions.id;

    const { limit, offset } = pageWindow(params);

    const [pageRows, totalRows, customTypes] = await Promise.all([
      db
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
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db
        .select({ value: count() })
        .from(missions)
        .leftJoin(cities, eq(missions.cityId, cities.id))
        .where(where),
      db.select().from(missionTypesCustom).orderBy(asc(missionTypesCustom.name)),
    ]);

    const missionIds = pageRows.map((row) => row.id);
    const [assigns, results] =
      missionIds.length > 0
        ? await Promise.all([
            db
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
              .innerJoin(volunteers, eq(missionAssignments.volunteerId, volunteers.id))
              .where(inArray(missionAssignments.missionId, missionIds))
              .orderBy(asc(missionAssignments.id)),
            db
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
              .innerJoin(volunteers, eq(missionResults.volunteerId, volunteers.id))
              .where(inArray(missionResults.missionId, missionIds))
              .orderBy(asc(missionResults.id)),
          ])
        : [[], []];

    const assignsByMission = new Map<number, typeof assigns>();
    for (const assignment of assigns) {
      const list = assignsByMission.get(assignment.missionId) ?? [];
      list.push(assignment);
      assignsByMission.set(assignment.missionId, list);
    }
    const resultsByMission = new Map<number, typeof results>();
    for (const result of results) {
      const list = resultsByMission.get(result.missionId) ?? [];
      list.push(result);
      resultsByMission.set(result.missionId, list);
    }

    const enriched = pageRows.map((mission) => ({
      ...mission,
      assignments: assignsByMission.get(mission.id) ?? [],
      results: resultsByMission.get(mission.id) ?? [],
    }));

    return NextResponse.json({
      ...buildListResult(enriched, Number(totalRows[0]?.value ?? 0), params),
      customTypes,
    });
  } catch (err) {
    console.error("GET missions error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch field missions.") },
      { status: 500 }
    );
  }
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
