import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employees, leaveRequests } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/** One leave application with the employee name, for the view / edit dialog. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("leaves", "view");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const [row] = await db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      employeeName: employees.fullName,
      designation: employees.designation,
      leaveType: leaveRequests.leaveType,
      fromDate: leaveRequests.fromDate,
      toDate: leaveRequests.toDate,
      days: leaveRequests.days,
      status: leaveRequests.status,
      reason: leaveRequests.reason,
      approvedBy: leaveRequests.approvedBy,
      createdAt: leaveRequests.createdAt,
    })
    .from(leaveRequests)
    .leftJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .where(eq(leaveRequests.id, Number(id)))
    .limit(1);

  if (!row) return NextResponse.json({ error: "Leave not found" }, { status: 404 });
  return NextResponse.json({ row });
}

/**
 * Updates a leave application.
 *
 * `{ status }` alone approves / rejects it (the original behaviour); sending the
 * application fields edits the record itself.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("leaves", "edit");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const numId = Number(id);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const [existing] = await db
    .select()
    .from(leaveRequests)
    .where(eq(leaveRequests.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Leave not found" }, { status: 404 });
  }

  try {
    const statusOnly = body.status !== undefined && body.fromDate === undefined;

    const [updated] = await db
      .update(leaveRequests)
      .set(
        statusOnly
          ? {
              status: String(body.status || "Approved"),
              approvedBy: auth.user.fullName,
            }
          : {
              employeeId: body.employeeId ? Number(body.employeeId) : existing.employeeId,
              leaveType:
                body.leaveType === undefined ? existing.leaveType : String(body.leaveType),
              fromDate: body.fromDate === undefined ? existing.fromDate : String(body.fromDate),
              toDate: body.toDate === undefined ? existing.toDate : String(body.toDate),
              days: body.days !== undefined ? Number(body.days) || 0 : existing.days,
              reason: body.reason === undefined ? existing.reason : String(body.reason ?? ""),
              status: body.status === undefined ? existing.status : String(body.status),
              approvedBy:
                body.status === undefined ? existing.approvedBy : auth.user.fullName,
            }
      )
      .where(eq(leaveRequests.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "leaves",
      action: statusOnly ? "update" : "edit",
      recordId: String(numId),
      summary: statusOnly
        ? `Updated leave #${numId} status to ${updated?.status}`
        : `Edited leave application #${numId}`,
      changes: diffRows(
        existing as unknown as Record<string, unknown>,
        updated as unknown as Record<string, unknown>
      ),
    });

    return NextResponse.json({ row: updated });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to update the leave application.") },
      { status: 400 }
    );
  }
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
