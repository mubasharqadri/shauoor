import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { leaveRequests } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("leaves", "edit");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const body = await req.json();
  const [updated] = await db
    .update(leaveRequests)
    .set({
      status: body.status || "Approved",
      approvedBy: auth.user.fullName,
    })
    .where(eq(leaveRequests.id, Number(id)))
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "leaves",
    action: "update",
    recordId: id,
    summary: `Updated leave #${id} status to ${updated?.status}`,
  });

  return NextResponse.json({ row: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("leaves", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  await db.delete(leaveRequests).where(eq(leaveRequests.id, Number(id)));
  return NextResponse.json({ ok: true });
}
