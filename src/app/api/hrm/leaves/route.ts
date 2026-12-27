import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { leaveRequests, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";
import { count, eq } from "drizzle-orm";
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
  const auth = await requireAccess("leaves", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["employeeName", "status", "leaveType", "fromDate", "days"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status", "leaveType"],
    });

    const where = combine([
      containsSearch(params.q, [employees.fullName, employees.code, employees.department, leaveRequests.leaveType, leaveRequests.status, leaveRequests.fromDate]),
      params.filters.status ? exactFilter(leaveRequests.status, params.filters.status) : undefined,
      params.filters.leaveType ? exactFilter(leaveRequests.leaveType, params.filters.leaveType) : undefined,
    ]);

    const sortColumn =
      params.sortKey === "employeeName" ? employees.fullName :
      params.sortKey === "status" ? leaveRequests.status :
      params.sortKey === "leaveType" ? leaveRequests.leaveType :
      params.sortKey === "fromDate" ? leaveRequests.fromDate :
      params.sortKey === "days" ? leaveRequests.days :
      leaveRequests.id;

    const { limit, offset } = pageWindow(params);

    const [rows, totalRows] = await Promise.all([
      db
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
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db
        .select({ value: count() })
        .from(leaveRequests)
        .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
        .where(where),
    ]);

    return NextResponse.json(
      buildListResult(rows, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET leaves error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch records.") },
      { status: 500 }
    );
  }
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
