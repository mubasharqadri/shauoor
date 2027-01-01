import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getVolunteerSession } from "@/lib/portalAuth";
import {
  volunteers,
  missions,
  missionAssignments,
  missionResults,
  cities,
} from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { logAudit } from "@/lib/audit";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler() {
  await ensureSeeded();
  const session = await getVolunteerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [vol] = await db
    .select()
    .from(volunteers)
    .where(eq(volunteers.id, session.id))
    .limit(1);

  if (!vol) {
    return NextResponse.json({ error: "Volunteer not found" }, { status: 404 });
  }

  const assigned = await db
    .select({
      assignmentId: missionAssignments.id,
      note: missionAssignments.note,
      assignmentStatus: missionAssignments.status,
      missionId: missions.id,
      title: missions.title,
      missionType: missions.missionType,
      urgency: missions.urgency,
      status: missions.status,
      missionDate: missions.missionDate,
      dueDate: missions.dueDate,
      areaText: missions.areaText,
      description: missions.description,
      notes: missions.notes,
      cityName: cities.name,
    })
    .from(missionAssignments)
    .innerJoin(missions, eq(missionAssignments.missionId, missions.id))
    .leftJoin(cities, eq(missions.cityId, cities.id))
    .where(eq(missionAssignments.volunteerId, vol.id))
    .orderBy(desc(missions.id))
    .limit(100);

  const results = await db
    .select({
      id: missionResults.id,
      missionId: missionResults.missionId,
      missionTitle: missions.title,
      outcome: missionResults.outcome,
      feedback: missionResults.feedback,
      location: missionResults.location,
      shareOnWebsite: missionResults.shareOnWebsite,
      mediaUrls: missionResults.mediaUrls,
      submittedAt: missionResults.submittedAt,
    })
    .from(missionResults)
    .leftJoin(missions, eq(missionResults.missionId, missions.id))
    .where(eq(missionResults.volunteerId, vol.id))
    .orderBy(desc(missionResults.submittedAt))
    .limit(100);

  return NextResponse.json({
    volunteer: {
      id: vol.id,
      fullName: vol.fullName,
      email: vol.email,
      phone: vol.phone,
      city: vol.city,
      volunteerType: vol.volunteerType,
      skills: vol.skills,
    },
    assignedMissions: assigned,
    results,
  });
}

async function POSTHandler(req: NextRequest) {
  await ensureSeeded();
  const session = await getVolunteerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const missionId = Number(body.missionId);
  if (!missionId) {
    return NextResponse.json({ error: "Mission is required." }, { status: 400 });
  }

  const [assignment]=await db.select({id:missionAssignments.id}).from(missionAssignments).where(and(eq(missionAssignments.missionId,missionId),eq(missionAssignments.volunteerId,session.id))).limit(1);
  if(!assignment)return NextResponse.json({error:"You are not assigned to this mission."},{status:403});
  const [created] = await db
    .insert(missionResults)
    .values({
      missionId,
      volunteerId: session.id,
      outcome: body.outcome || "success",
      feedback: body.feedback || "",
      location: body.location || "",
      shareOnWebsite: false,
      mediaUrls: Array.isArray(body.mediaUrls) ? body.mediaUrls : [],
    })
    .returning();

  await logAudit({
    userName: session.name,
    module: "missions",
    action: "result_submit",
    recordId: String(missionId),
    summary: `Volunteer ${session.name} submitted mission #${missionId} result (${created.outcome})`,
  });

  return NextResponse.json({ result: created }, { status: 201 });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load the volunteer dashboard.");
export const POST = apiRoute(POSTHandler, "Failed to load the volunteer dashboard.");
