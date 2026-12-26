import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { attendanceLogs, employees, remoteWorkRequests } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { desc, eq, sql } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/** Cap on rows returned to the approvals table; the count is always exact. */
const REMOTE_LIMIT = 200;

export async function GET() {
  const auth = await requireAccess("attendance", "view");
  if ("error" in auth) return auth.error;

  try {
    const [rows, totals] = await Promise.all([
      db
        .select({
          id: remoteWorkRequests.id,
          employeeId: remoteWorkRequests.employeeId,
          employeeName: employees.fullName,
          fromDate: remoteWorkRequests.fromDate,
          toDate: remoteWorkRequests.toDate,
          location: remoteWorkRequests.location,
          reason: remoteWorkRequests.reason,
          status: remoteWorkRequests.status,
          approvedBy: remoteWorkRequests.approvedBy,
          approvedAt: remoteWorkRequests.approvedAt,
        })
        .from(remoteWorkRequests)
        .innerJoin(employees, eq(remoteWorkRequests.employeeId, employees.id))
        .orderBy(desc(remoteWorkRequests.id))
        .limit(REMOTE_LIMIT),
      db.select({ value: sql<string>`count(*)` }).from(remoteWorkRequests),
    ]);

    const total = Number(totals[0]?.value ?? 0);
    return NextResponse.json({ rows, total, truncated: total > rows.length });
  } catch (err) {
    console.error("GET remote work error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch remote work requests.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("attendance", "create");
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const [created] = await db
    .insert(remoteWorkRequests)
    .values({
      employeeId: Number(body.employeeId),
      fromDate: body.fromDate,
      toDate: body.toDate,
      location: body.location || "",
      reason: body.reason || "",
      status: "Pending",
    })
    .returning();

  return NextResponse.json({ row: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAccess("attendance", "edit");
  if ("error" in auth) return auth.error;

  const { id, action } = await req.json();
  const [reqRow] = await db
    .select()
    .from(remoteWorkRequests)
    .where(eq(remoteWorkRequests.id, Number(id)))
    .limit(1);

  if (!reqRow) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  if (action === "approve") {
    const [emp] = await db
      .select()
      .from(employees)
      .where(eq(employees.id, reqRow.employeeId))
      .limit(1);

    const [updated] = await db
      .update(remoteWorkRequests)
      .set({
        status: "Approved",
        approvedBy: auth.user.fullName,
        approvedAt: new Date(),
      })
      .where(eq(remoteWorkRequests.id, reqRow.id))
      .returning();

    // Auto-mark attendance for entire period, skipping weekends (Sat/Sun)
    const start = new Date(reqRow.fromDate);
    const end = new Date(reqRow.toDate);
    let daysMarked = 0;
    const cur = new Date(start);
    while (cur <= end && daysMarked < 45) {
      const day = cur.getDay();
      if (day !== 0 && day !== 6) {
        const dateStr = cur.toISOString().slice(0, 10);
        await db.insert(attendanceLogs).values({
          employeeId: reqRow.employeeId,
          date: dateStr,
          status: "Present",
          officeTimeIn: emp?.timeIn || "09:00",
          officeTimeOut: emp?.timeOut || "17:00",
          checkIn: emp?.timeIn || "09:00",
          checkOut: emp?.timeOut || "17:00",
          lateMinutes: 0,
          mode: "remote",
          remarks: `Remote work approved (${reqRow.location})`,
        });
        daysMarked++;
      }
      cur.setDate(cur.getDate() + 1);
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "attendance",
      action: "approve_remote",
      recordId: String(reqRow.id),
      summary: `Approved remote work for ${emp?.fullName}; auto-marked ${daysMarked} weekdays`,
    });

    return NextResponse.json({ row: updated, daysMarked });
  }

  const [updated] = await db
    .update(remoteWorkRequests)
    .set({ status: "Rejected", approvedBy: auth.user.fullName })
    .where(eq(remoteWorkRequests.id, reqRow.id))
    .returning();
  return NextResponse.json({ row: updated });
}
