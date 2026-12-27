import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { attendanceLogs } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { eq } from "drizzle-orm";

const h = createCrudItemHandlers({
  table: attendanceLogs,
  module: "attendance",
  label: "Attendance",
});

export const GET = h.GET as unknown as (
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) => Promise<NextResponse>;

export const DELETE = h.DELETE;

/**
 * Full attendance edit.
 *
 * The generic CRUD patch is used for the normal fields, but the audit trail and
 * the late-minutes / mode handling are attendance-specific, so they live here.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("attendance", "edit");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const [existing] = await db
    .select()
    .from(attendanceLogs)
    .where(eq(attendanceLogs.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Attendance record not found" }, { status: 404 });
  }

  const text = (key: string, fallback: string) =>
    body[key] === undefined ? fallback : String(body[key] ?? "");

  const [updated] = await db
    .update(attendanceLogs)
    .set({
      employeeId: body.employeeId ? Number(body.employeeId) : existing.employeeId,
      date: text("date", existing.date),
      status: text("status", existing.status),
      officeTimeIn: text("officeTimeIn", existing.officeTimeIn ?? ""),
      officeTimeOut: text("officeTimeOut", existing.officeTimeOut ?? ""),
      checkIn: text("checkIn", existing.checkIn ?? ""),
      checkOut: text("checkOut", existing.checkOut ?? ""),
      lateMinutes:
        body.lateMinutes !== undefined ? Number(body.lateMinutes) || 0 : existing.lateMinutes,
      mode: text("mode", existing.mode),
      remarks: text("remarks", existing.remarks ?? ""),
    })
    .where(eq(attendanceLogs.id, numId))
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "attendance",
    action: "edit",
    recordId: String(numId),
    summary: `Updated attendance for ${updated.date}`,
    changes: diffRows(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>
    ),
  });

  return NextResponse.json({ row: updated });
}
