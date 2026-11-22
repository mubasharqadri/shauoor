import { NextResponse } from "next/server";
import { db } from "@/db";
import { salaryRuns, salarySlips, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireAccess("salaries", "view");
  if ("error" in auth) return auth.error;

  const runs = await db.select().from(salaryRuns).orderBy(desc(salaryRuns.id));
  const slips = await db
    .select({
      id: salarySlips.id,
      runId: salarySlips.runId,
      employeeId: salarySlips.employeeId,
      employeeName: employees.fullName,
      employeeCode: employees.code,
      department: employees.department,
      basicSalary: salarySlips.basicSalary,
      allowances: salarySlips.allowances,
      otherDeductions: salarySlips.otherDeductions,
      otherDeductionDesc: salarySlips.otherDeductionDesc,
      taxAmount: salarySlips.taxAmount,
      loanDeduction: salarySlips.loanDeduction,
      advanceDeduction: salarySlips.advanceDeduction,
      grossSalary: salarySlips.grossSalary,
      netSalary: salarySlips.netSalary,
      status: salarySlips.status,
    })
    .from(salarySlips)
    .innerJoin(employees, eq(salarySlips.employeeId, employees.id));

  const enriched = runs.map((r) => ({
    ...r,
    slips: slips.filter((s) => s.runId === r.id),
  }));

  return NextResponse.json({ rows: enriched });
}
