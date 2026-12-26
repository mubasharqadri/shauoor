import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { attendanceLogs, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { count, eq, gte, lte } from "drizzle-orm";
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

function computeLateMinutes(officeIn: string, checkIn: string): number {
  if (!officeIn || !checkIn) return 0;
  const [oh, om] = officeIn.split(":").map(Number);
  const [ch, cm] = checkIn.split(":").map(Number);
  if (Number.isNaN(oh) || Number.isNaN(ch)) return 0;
  const diff = ch * 60 + (cm || 0) - (oh * 60 + (om || 0));
  return diff > 0 ? diff : 0;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("attendance", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 50,
      allowedSorts: ["id", "date", "employeeName", "status", "lateMinutes"],
      defaultSort: "date",
      defaultDir: "desc",
      allowedFilters: ["status", "mode", "date"],
    });

    const { limit, offset } = pageWindow(params);

    // Date-range filters (`from` / `to`) are applied in SQL.
    const fromDate = url.searchParams.get("from") || "";
    const toDate = url.searchParams.get("to") || "";

    const where = combine([
      containsSearch(params.q, [
        employees.fullName,
        employees.code,
        employees.department,
        attendanceLogs.date,
        attendanceLogs.status,
      ]),
      params.filters.status ? exactFilter(attendanceLogs.status, params.filters.status) : undefined,
      params.filters.mode ? exactFilter(attendanceLogs.mode, params.filters.mode) : undefined,
      params.filters.date ? exactFilter(attendanceLogs.date, params.filters.date) : undefined,
      fromDate ? gte(attendanceLogs.date, fromDate) : undefined,
      toDate ? lte(attendanceLogs.date, toDate) : undefined,
    ]);

    const sortColumn =
      params.sortKey === "employeeName"
        ? employees.fullName
        : params.sortKey === "status"
          ? attendanceLogs.status
          : params.sortKey === "lateMinutes"
            ? attendanceLogs.lateMinutes
            : params.sortKey === "date"
              ? attendanceLogs.date
              : attendanceLogs.id;

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          id: attendanceLogs.id,
          employeeId: attendanceLogs.employeeId,
          employeeName: employees.fullName,
          employeeCode: employees.code,
          department: employees.department,
          empTimeIn: employees.timeIn,
          empTimeOut: employees.timeOut,
          date: attendanceLogs.date,
          status: attendanceLogs.status,
          officeTimeIn: attendanceLogs.officeTimeIn,
          officeTimeOut: attendanceLogs.officeTimeOut,
          checkIn: attendanceLogs.checkIn,
          checkOut: attendanceLogs.checkOut,
          lateMinutes: attendanceLogs.lateMinutes,
          mode: attendanceLogs.mode,
          remarks: attendanceLogs.remarks,
        })
        .from(attendanceLogs)
        .innerJoin(employees, eq(attendanceLogs.employeeId, employees.id))
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db
        .select({ value: count() })
        .from(attendanceLogs)
        .innerJoin(employees, eq(attendanceLogs.employeeId, employees.id))
        .where(where),
    ]);

    return NextResponse.json(
      buildListResult(rows, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET attendance error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch attendance logs.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (Array.isArray(body.importRows)) {
    const auth = await requireAccess("attendance", "import");
    if ("error" in auth) return auth.error;
    const inserted = [];
    for (const r of body.importRows) {
      const empId = Number(r.employeeId);
      const [emp] = await db.select().from(employees).where(eq(employees.id, empId)).limit(1);
      // An uploaded file may carry its own office timings; fall back to the employee.
      const officeIn = String(r.officeTimeIn || emp?.timeIn || "09:00");
      const officeOut = String(r.officeTimeOut || emp?.timeOut || "17:00");
      const clearTimes = r.status === "Absent" || r.status === "Leave";
      const checkIn = clearTimes ? "" : r.checkIn || "";
      const checkOut = clearTimes ? "" : r.checkOut || "";
      const lateMinutes = clearTimes ? 0 : computeLateMinutes(officeIn, checkIn);
      const [c] = await db
        .insert(attendanceLogs)
        .values({
          employeeId: empId,
          date: r.date || new Date().toISOString().slice(0, 10),
          status: r.status || "Present",
          officeTimeIn: officeIn,
          officeTimeOut: officeOut,
          checkIn,
          checkOut,
          lateMinutes,
          mode: r.mode || "office",
          remarks: r.remarks || "",
        })
        .returning();
      inserted.push(c);
    }
    return NextResponse.json({ rows: inserted }, { status: 201 });
  }

  const auth = await requireAccess("attendance", "create");
  if ("error" in auth) return auth.error;

  const empId = Number(body.employeeId);
  const [emp] = await db.select().from(employees).where(eq(employees.id, empId)).limit(1);
  if (!emp) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const clearTimes = body.status === "Absent" || body.status === "Leave";
  const officeIn = emp.timeIn || "09:00";
  const officeOut = emp.timeOut || "17:00";
  const checkIn = clearTimes ? "" : body.checkIn || "";
  const checkOut = clearTimes ? "" : body.checkOut || "";
  const lateMinutes = clearTimes ? 0 : computeLateMinutes(officeIn, checkIn);
  const computedStatus =
    !clearTimes && lateMinutes > 10 && body.status === "Present"
      ? "Late"
      : body.status || "Present";

  const [created] = await db
    .insert(attendanceLogs)
    .values({
      employeeId: empId,
      date: body.date || new Date().toISOString().slice(0, 10),
      status: computedStatus,
      officeTimeIn: officeIn,
      officeTimeOut: officeOut,
      checkIn,
      checkOut,
      lateMinutes,
      mode: body.mode || "office",
      remarks: body.remarks || "",
    })
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "attendance",
    action: "create",
    recordId: String(created.id),
    summary: `Marked ${computedStatus} for ${emp.fullName} on ${created.date}`,
  });

  return NextResponse.json({ row: created }, { status: 201 });
}
