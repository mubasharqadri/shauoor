import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  employees,
  attendanceLogs,
  leaveRequests,
  employeeLoans,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("hrm_reports", "view");
  if ("error" in auth) return auth.error;

  const [allEmps, allAtt, allLeaves, allLoans] = await Promise.all([
    db.select().from(employees),
    db.select().from(attendanceLogs),
    db.select().from(leaveRequests),
    db
      .select({
        id: employeeLoans.id,
        employeeName: employees.fullName,
        department: employees.department,
        amount: employeeLoans.amount,
        remainingAmount: employeeLoans.remainingAmount,
        monthlyDeduction: employeeLoans.monthlyDeduction,
        status: employeeLoans.status,
      })
      .from(employeeLoans)
      .innerJoin(employees, eq(employeeLoans.employeeId, employees.id)),
  ]);

  // Payroll by department
  const deptMap = new Map<string, { department: string; headcount: number; totalSalary: number }>();
  for (const e of allEmps) {
    if (e.status === "Resigned" || e.status === "Terminated") continue;
    const cur = deptMap.get(e.department) || {
      department: e.department,
      headcount: 0,
      totalSalary: 0,
    };
    cur.headcount += 1;
    cur.totalSalary += Number(e.salary || 0);
    deptMap.set(e.department, cur);
  }

  // Attendance summary per employee
  const attSummary = allEmps.map((e) => {
    const logs = allAtt.filter((a) => a.employeeId === e.id);
    return {
      code: e.code,
      fullName: e.fullName,
      department: e.department,
      present: logs.filter((l) => l.status === "Present").length,
      late: logs.filter((l) => l.status === "Late").length,
      absent: logs.filter((l) => l.status === "Absent").length,
      remote: logs.filter((l) => l.mode === "remote").length,
    };
  });

  // Leave balance summary
  const leaveSummary = allEmps.map((e) => {
    const approved = allLeaves
      .filter((l) => l.employeeId === e.id && l.status === "Approved")
      .reduce((s, l) => s + Number(l.days || 0), 0);
    return {
      code: e.code,
      fullName: e.fullName,
      department: e.department,
      annualEntitlement: 24,
      takenDays: approved,
      remainingDays: Math.max(0, 24 - approved),
    };
  });

  return NextResponse.json({
    payrollByDept: Array.from(deptMap.values()),
    attendanceSummary: attSummary,
    leaveBalance: leaveSummary,
    outstandingLoans: allLoans.filter((l) => l.status === "Active"),
  });
}
