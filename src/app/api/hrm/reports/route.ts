import { NextResponse } from "next/server";
import { db } from "@/db";
import { employeeAdvances } from "@/db/schema";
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

  const [allEmps, allAtt, allLeaves, allLoans, allAdvs] = await Promise.all([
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
    db.select().from(employeeAdvances),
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
      halfDay: logs.filter((l) => l.status === "Half-Day").length,
      lateMinutes: logs.reduce((sum, l) => sum + Number(l.lateMinutes || 0), 0),
      totalLogs: logs.length,
    };
  });

  // Designation mix (professional headcount analysis)
  const designationMap = new Map<
    string,
    { designation: string; department: string; headcount: number; totalSalary: number }
  >();
  for (const e of allEmps) {
    if (e.status === "Resigned" || e.status === "Terminated") continue;
    const key = `${e.designation}||${e.department}`;
    const cur = designationMap.get(key) || {
      designation: e.designation,
      department: e.department,
      headcount: 0,
      totalSalary: 0,
    };
    cur.headcount += 1;
    cur.totalSalary += Number(e.salary || 0);
    designationMap.set(key, cur);
  }

  // Employment status summary
  const statusMap = new Map<string, { status: string; headcount: number; totalSalary: number }>();
  for (const e of allEmps) {
    const cur = statusMap.get(e.status) || { status: e.status, headcount: 0, totalSalary: 0 };
    cur.headcount += 1;
    cur.totalSalary += Number(e.salary || 0);
    statusMap.set(e.status, cur);
  }

  // Gender mix of active staff
  const genderMap = new Map<string, { gender: string; headcount: number }>();
  for (const e of allEmps) {
    if (e.status === "Resigned" || e.status === "Terminated") continue;
    const key = e.gender || "Unspecified";
    const cur = genderMap.get(key) || { gender: key, headcount: 0 };
    cur.headcount += 1;
    genderMap.set(key, cur);
  }

  // Bank / cash salary payment split from the employee master
  const paymentMap = new Map<
    string,
    { channel: string; bankName: string; headcount: number; totalSalary: number }
  >();
  for (const e of allEmps) {
    if (e.status === "Resigned" || e.status === "Terminated") continue;
    const isBank = e.paymentMode === "bank";
    const bankName = isBank ? e.bankName || "Unspecified bank" : "";
    const key = isBank ? `bank||${bankName}` : "cash";
    const cur = paymentMap.get(key) || {
      channel: isBank ? "Bank" : "Cash",
      bankName,
      headcount: 0,
      totalSalary: 0,
    };
    cur.headcount += 1;
    cur.totalSalary += Number(e.salary || 0);
    paymentMap.set(key, cur);
  }

  // Salary bank detail directory
  const bankDirectory = allEmps
    .filter((e) => e.status !== "Resigned" && e.status !== "Terminated")
    .map((e) => ({
      code: e.code,
      fullName: e.fullName,
      designation: e.designation,
      department: e.department,
      paymentMode: e.paymentMode === "bank" ? "Bank" : "Cash",
      bankName: e.bankName || "",
      bankBranch: e.bankBranch || "",
      bankAccountTitle: e.bankAccountTitle || e.fullName,
      bankAccountNo: e.bankAccountNo || "",
      salary: Number(e.salary || 0),
    }));

  // Probation & confirmation due within the next 60 days
  const today = new Date();
  const probationDue = allEmps
    .filter((e) => e.status === "Probation" || e.status === "Active" || e.status === "Confirmed")
    .map((e) => {
      const joined = new Date(e.dateOfJoining);
      const months = Number(e.probationMonths || 3);
      const confirmOn = new Date(joined);
      confirmOn.setMonth(confirmOn.getMonth() + months);
      const daysLeft = Math.round((confirmOn.getTime() - today.getTime()) / 86400000);
      return {
        code: e.code,
        fullName: e.fullName,
        department: e.department,
        designation: e.designation,
        dateOfJoining: e.dateOfJoining,
        probeEndDate: confirmOn.toISOString().slice(0, 10),
        daysLeft,
        status: e.status,
      };
    })
    .filter((row) => row.daysLeft >= -30 && row.daysLeft <= 60)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // Service length (years of service)
  const serviceLength = allEmps
    .filter((e) => e.status !== "Resigned" && e.status !== "Terminated")
    .map((e) => {
      const joined = new Date(e.dateOfJoining);
      const years = (today.getTime() - joined.getTime()) / (365.25 * 86400000);
      return {
        code: e.code,
        fullName: e.fullName,
        department: e.department,
        designation: e.designation,
        dateOfJoining: e.dateOfJoining,
        years: Math.round(years * 10) / 10,
        band: years < 1 ? "0-1 yr" : years < 3 ? "1-3 yrs" : years < 5 ? "3-5 yrs" : "5+ yrs",
      };
    })
    .sort((a, b) => b.years - a.years);

  // Staff advances by status
  const advanceMap = new Map<string, { status: string; count: number; amount: number }>();
  for (const a of allAdvs) {
    const cur = advanceMap.get(a.status) || { status: a.status, count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += Number(a.amount || 0);
    advanceMap.set(a.status, cur);
  }

  // Approved leaves overlapping today
  const todayIso = today.toISOString().slice(0, 10);
  const leavesToday = allLeaves
    .filter(
      (l) =>
        l.status === "Approved" &&
        String(l.fromDate) <= todayIso &&
        String(l.toDate) >= todayIso
    )
    .map((l) => {
      const emp = allEmps.find((e) => e.id === l.employeeId);
      return {
        employeeName: emp?.fullName ?? "-",
        code: emp?.code ?? "-",
        department: emp?.department ?? "-",
        leaveType: l.leaveType,
        fromDate: l.fromDate,
        toDate: l.toDate,
        days: l.days,
        reason: l.reason ?? "",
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
    designationMix: Array.from(designationMap.values()),
    statusSummary: Array.from(statusMap.values()),
    genderMix: Array.from(genderMap.values()),
    paymentSplit: Array.from(paymentMap.values()),
    bankDirectory,
    probationDue,
    serviceLength,
    advancesSummary: Array.from(advanceMap.values()),
    leavesToday,
    totals: {
      employees: allEmps.length,
      active: allEmps.filter(
        (e) => e.status !== "Resigned" && e.status !== "Terminated"
      ).length,
      payroll: Array.from(deptMap.values()).reduce((sum, d) => sum + d.totalSalary, 0),
      cashStaff: Array.from(paymentMap.values())
        .filter((p) => p.channel === "Cash")
        .reduce((sum, p) => sum + p.headcount, 0),
      bankStaff: Array.from(paymentMap.values())
        .filter((p) => p.channel === "Bank")
        .reduce((sum, p) => sum + p.headcount, 0),
      loanOutstanding: allLoans
        .filter((l) => l.status === "Active")
        .reduce((sum, l) => sum + Number(l.remainingAmount || 0), 0),
    },
  });
}
