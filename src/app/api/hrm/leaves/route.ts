import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { leaveRequests, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("leaves", "view");
  if ("error" in auth) return auth.error;

  const rows = await db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      employeeName: employees.fullName,
      department: employees.department,
      leaveType: leaveRequests.leaveType,
      fromDate: leaveRequests.fromDate,
      toDate: leaveRequests.toDate,
      days: leaveRequests.days,
      status: leaveRequests.status,
      reason: leaveRequests.reason,
      approvedBy: leaveRequests.approvedBy,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .orderBy(desc(leaveRequests.id));

  return NextResponse.json({ rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("leaves", "create");
  if ("error" in auth) return auth.error;

  const b = await req.json();
  const start = new Date(b.fromDate);
  const end = new Date(b.toDate);
  const diffDays =
    !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())
      ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
      : Number(b.days || 1);

  const [created] = await db
    .insert(leaveRequests)
    .values({
      employeeId: Number(b.employeeId),
      leaveType: b.leaveType || "Casual",
      fromDate: b.fromDate,
      toDate: b.toDate,
      days: diffDays,
      status: "Pending",
      reason: b.reason || "",
    })
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "leaves",
    action: "create",
    recordId: String(created.id),
    summary: `Leave request (${created.leaveType}, ${diffDays} days)`,
  });

  return NextResponse.json({ row: created }, { status: 201 });
}
