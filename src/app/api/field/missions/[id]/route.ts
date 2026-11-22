import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { missions, missionAssignments } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("missions", "edit");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  const b = await req.json();

  if (b.action === "assign" && Array.isArray(b.volunteerIds)) {
    for (const vid of b.volunteerIds) {
      await db.insert(missionAssignments).values({
        missionId: numId,
        volunteerId: Number(vid),
        note: b.note || "",
        status: "Assigned",
      });
    }
    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "missions",
      action: "assign",
      recordId: id,
      summary: `Assigned ${b.volunteerIds.length} volunteer(s) to mission #${id}`,
    });
    return NextResponse.json({ ok: true });
  }

  const [updated] = await db
    .update(missions)
    .set({
      ...(b.title ? { title: b.title } : {}),
      ...(b.status ? { status: b.status } : {}),
      ...(b.urgency ? { urgency: b.urgency } : {}),
      ...(b.shareOnWebsite !== undefined ? { shareOnWebsite: Boolean(b.shareOnWebsite) } : {}),
      ...(b.notes !== undefined ? { notes: b.notes } : {}),
    })
    .where(eq(missions.id, numId))
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "missions",
    action: "update",
    recordId: id,
    summary: `Updated mission #${id}`,
  });

  return NextResponse.json({ row: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("missions", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  await db.delete(missions).where(eq(missions.id, Number(id)));
  return NextResponse.json({ ok: true });
}
