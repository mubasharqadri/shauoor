import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { salaryRuns, salarySlips, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/** One salary slip with employee & payroll-run context, for view / edit dialogs. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("salaries", "view");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const [row] = await db
    .select({
      id: salarySlips.id,
      runId: salarySlips.runId,
      employeeId: salarySlips.employeeId,
      employeeName: employees.fullName,
      employeeCode: employees.code,
      designation: employees.designation,
      department: employees.department,
      monthKey: salaryRuns.monthKey,
      basicSalary: salarySlips.basicSalary,
      allowances: salarySlips.allowances,
      otherDeductions: salarySlips.otherDeductions,
      otherDeductionDesc: salarySlips.otherDeductionDesc,
      taxAmount: salarySlips.taxAmount,
      loanDeduction: salarySlips.loanDeduction,
      advanceDeduction: salarySlips.advanceDeduction,
      grossSalary: salarySlips.grossSalary,
      netSalary: salarySlips.netSalary,
      paymentMode: salarySlips.paymentMode,
      bankName: salarySlips.bankName,
      bankAccountNo: salarySlips.bankAccountNo,
      remarks: salarySlips.remarks,
      status: salarySlips.status,
    })
    .from(salarySlips)
    .innerJoin(employees, eq(salarySlips.employeeId, employees.id))
    .innerJoin(salaryRuns, eq(salarySlips.runId, salaryRuns.id))
    .where(eq(salarySlips.id, Number(id)))
    .limit(1);

  if (!row) return NextResponse.json({ error: "Salary slip not found" }, { status: 404 });
  return NextResponse.json({ row });
}

/** Edit a salary slip; gross & net are recomputed and the payroll run totals refreshed. */
async function PATCHHandler(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("salaries", "edit");
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const slipId = Number(id);
    const body = (await req.json()) as Record<string, unknown>;

    const [existing] = await db
      .select()
      .from(salarySlips)
      .where(eq(salarySlips.id, slipId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Salary slip not found" }, { status: 404 });
    }

    const [run]=await db.select({voucherId:salaryRuns.voucherId,status:salaryRuns.status}).from(salaryRuns).where(eq(salaryRuns.id,existing.runId)).limit(1);
    if(run?.voucherId||run?.status==="Posted")return NextResponse.json({error:"Posted payroll cannot be edited directly. Reconcile and reverse through accounting before correction."},{status:409});
    const num = (key: string, fallback: string) =>
      body[key] === undefined || body[key] === ""
        ? Number(fallback)
        : Number(body[key]);

    const basic = num("basicSalary", existing.basicSalary);
    const allowances = num("allowances", existing.allowances);
    const tax = num("taxAmount", existing.taxAmount);
    const loan = num("loanDeduction", existing.loanDeduction);
    const advance = num("advanceDeduction", existing.advanceDeduction);
    const other = num("otherDeductions", existing.otherDeductions);
    const gross = Number((basic + allowances).toFixed(2));
    const net = Number(
      Math.max(0, gross - tax - loan - advance - other).toFixed(2)
    );

    const paymentMode =
      String(body.paymentMode ?? existing.paymentMode) === "bank" ? "bank" : "cash";

    const [updated] = await db
      .update(salarySlips)
      .set({
        basicSalary: basic.toFixed(2),
        allowances: allowances.toFixed(2),
        taxAmount: tax.toFixed(2),
        loanDeduction: loan.toFixed(2),
        advanceDeduction: advance.toFixed(2),
        otherDeductions: other.toFixed(2),
        otherDeductionDesc:
          body.otherDeductionDesc === undefined
            ? existing.otherDeductionDesc
            : String(body.otherDeductionDesc),
        grossSalary: gross.toFixed(2),
        netSalary: net.toFixed(2),
        paymentMode,
        bankName: body.bankName === undefined ? existing.bankName : String(body.bankName),
        bankAccountNo:
          body.bankAccountNo === undefined
            ? existing.bankAccountNo
            : String(body.bankAccountNo),
        remarks: body.remarks === undefined ? existing.remarks : String(body.remarks),
        status: body.status === undefined ? existing.status : String(body.status),
      })
      .where(eq(salarySlips.id, slipId))
      .returning();

    // Refresh run totals from all slips of the run.
    const siblings = await db
      .select()
      .from(salarySlips)
      .where(eq(salarySlips.runId, existing.runId));

    const totals = siblings.reduce(
      (acc, slip) => {
        acc.gross += Number(slip.grossSalary);
        acc.tax += Number(slip.taxAmount);
        acc.deductions +=
          Number(slip.loanDeduction) +
          Number(slip.advanceDeduction) +
          Number(slip.otherDeductions);
        acc.net += Number(slip.netSalary);
        return acc;
      },
      { gross: 0, tax: 0, deductions: 0, net: 0 }
    );

    await db
      .update(salaryRuns)
      .set({
        totalGross: totals.gross.toFixed(2),
        totalTax: totals.tax.toFixed(2),
        totalDeductions: totals.deductions.toFixed(2),
        totalNet: totals.net.toFixed(2),
        employeeCount: siblings.length,
      })
      .where(eq(salaryRuns.id, existing.runId));

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "salaries",
      action: "update",
      recordId: String(slipId),
      summary: `Edited salary slip #${slipId} (net PKR ${net.toLocaleString()})`,
      changes: diffRows(existing, updated),
    });

    return NextResponse.json({ row: updated, totals });
  } catch (err) {
    console.error("PATCH salary slip error:");
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to update salary slip.") },
      { status: 500 }
    );
  }
}

export const PATCH=financialRoute(PATCHHandler);
