import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSeeded } from "@/db/seed";
import {
  missions,
  cities,
  missionAssignments,
  missionResults,
  volunteers,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getVolunteerSession } from "@/lib/portalAuth";
import { logAudit } from "@/lib/audit";
import { apiRoute } from "@/lib/route-handler";

async function GETHandler(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const { id } = await context.params;
  const missionId = Number(id);

  const [mission] = await db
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
      shareOnWebsite: missions.shareOnWebsite,
      description: missions.description,

      cityName: cities.name,
    })
    .from(missions)
    .leftJoin(cities, eq(missions.cityId, cities.id))
    .where(eq(missions.id, missionId))
    .limit(1);

  if (!mission || !mission.shareOnWebsite) {
    return NextResponse.json({ error: "Mission not found" }, { status: 404 });
  }

  const team = await db
    .select({
      id: missionAssignments.id,
      volunteerId: volunteers.id,
      volunteerName: volunteers.fullName,
      volunteerType: volunteers.volunteerType,
      city: volunteers.city,
      note: missionAssignments.note,
      joinedViaPublic: missionAssignments.joinedViaPublic,
    })
    .from(missionAssignments)
    .innerJoin(volunteers, eq(missionAssignments.volunteerId, volunteers.id))
    .where(eq(missionAssignments.missionId, missionId));

  const results = await db
    .select({
      id: missionResults.id,
      outcome: missionResults.outcome,
      feedback: missionResults.feedback,
      location: missionResults.location,
      mediaUrls: missionResults.mediaUrls,
      submittedAt: missionResults.submittedAt,
      volunteerName: volunteers.fullName,
    })
    .from(missionResults)
    .innerJoin(volunteers, eq(missionResults.volunteerId, volunteers.id))
    .where(
      and(
        eq(missionResults.missionId, missionId),
        eq(missionResults.shareOnWebsite, true)
      )
    );

  const volSession = await getVolunteerSession();
  const alreadyJoined = volSession
    ? team.some((t) => t.volunteerId === volSession.id)
    : false;

  return NextResponse.json({
    mission,
    team:team.map(({id,volunteerName,volunteerType,city})=>({id,volunteerName,volunteerType,city})),
    results,
    volunteerSession: volSession,
    alreadyJoined,
  });
}

async function POSTHandler(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const volSession = await getVolunteerSession();
  if (!volSession) {
    return NextResponse.json(
      { error: "Please sign in as a volunteer to join this mission." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const missionId = Number(id);
  const body = await req.json().catch(() => ({}));

  const [mission] = await db
    .select()
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);

  if (!mission || !mission.shareOnWebsite) {
    return NextResponse.json({ error: "Mission not found" }, { status: 404 });
  }

  const existing = await db
    .select()
    .from(missionAssignments)
    .where(
      and(
        eq(missionAssignments.missionId, missionId),
        eq(missionAssignments.volunteerId, volSession.id)
      )
    );

  if (existing.length > 0) {
    return NextResponse.json({ message: "Already joined this mission", assignment: existing[0] });
  }

  const currentTeam = await db
    .select()
    .from(missionAssignments)
    .where(eq(missionAssignments.missionId, missionId));

  if (mission.maxHelpers && currentTeam.length >= mission.maxHelpers) {
    return NextResponse.json(
      { error: "This mission has reached its maximum volunteer capacity." },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(missionAssignments)
    .values({
      missionId,
      volunteerId: volSession.id,
      note: body.note || "Self-joined via public mission page",
      joinedViaPublic: true,
      status: "Assigned",
    })
    .returning();

  await logAudit({
    userName: volSession.name,
    module: "missions",
    action: "self_join",
    recordId: String(missionId),
    summary: `Volunteer ${volSession.name} self-joined mission #${missionId}`,
  });

  return NextResponse.json({ assignment: created }, { status: 201 });
}

// Every failure becomes JSON with a readable message (never an empty 500 body).
export const GET = apiRoute(GETHandler, "Failed to load this mission.");
export const POST = apiRoute(POSTHandler, "Failed to load this mission.");
