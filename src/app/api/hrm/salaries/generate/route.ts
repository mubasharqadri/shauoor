import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  employees,
  taxSlabs,
  employeeLoans,
  employeeAdvances,
  salaryRuns,
  salarySlips,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import { logAudit } from "@/lib/audit";
import { asc, eq } from "drizzle-orm";

function calcMonthlyTax(
  monthlyGross: number,
  slabs: Array<{ minIncome: string; maxIncome: string; fixedTax: string; ratePercent: string }>
): number {
  const annualGross = monthlyGross * 12;
  for (const s of slabs) {
    const min = Number(s.minIncome);
    const max = Number(s.maxIncome);
    if (annualGross >= min && annualGross <= max) {
      const baseStart = min > 0 ? min - 1 : 0;
      const annualTax =
        Number(s.fixedTax) +
        (Number(s.ratePercent) / 100) * Math.max(0, annualGross - baseStart);
      return Math.round(annualTax / 12);
    }
  }
  return 0;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("salaries", "view");
  if ("error" in auth) return auth.error;

  const monthKey =
    new URL(req.url).searchParams.get("monthKey") ||
    new Date().toISOString().slice(0, 7);

  const [allEmps, slabs, activeLoans, approvedAdvs] = await Promise.all([
    db.select().from(employees).orderBy(asc(employees.code)),
    db.select().from(taxSlabs).orderBy(asc(taxSlabs.minIncome)),
    db.select().from(employeeLoans).where(eq(employeeLoans.status, "Active")),
    db.select().from(employeeAdvances).where(eq(employeeAdvances.status, "Approved")),
  ]);

  const activeEmps = allEmps.filter(
    (e) => e.status !== "Resigned" && e.status !== "Terminated"
  );

  const preview = activeEmps.map((emp) => {
    const basic = Number(emp.salary || 0);
    const allowances = Number(emp.commissionHonor || 0);
    const gross = basic + allowances;
    const tax = calcMonthlyTax(gross, slabs);
    const loanDed = activeLoans
      .filter((l) => l.employeeId === emp.id)
      .reduce(
        (s, l) =>
          s + Math.min(Number(l.monthlyDeduction), Number(l.remainingAmount)),
        0
      );
    const advDed = approvedAdvs
      .filter((a) => a.employeeId === emp.id && a.monthKey === monthKey)
      .reduce((s, a) => s + Number(a.amount), 0);
    const net = Math.max(0, gross - tax - loanDed - advDed);

    return {
      employeeId: emp.id,
      code: emp.code,
      fullName: emp.fullName,
      department: emp.department,
      designation: emp.designation,
      paymentMode: emp.paymentMode === "bank" ? "bank" : "cash",
      bankName: emp.bankName ?? "",
      bankAccountNo: emp.bankAccountNo ?? "",
      basicSalary: basic,
      allowances,
      otherDeductions: 0,
      otherDeductionDesc: "",
      taxAmount: tax,
      loanDeduction: loanDed,
      advanceDeduction: advDed,
      grossSalary: gross,
      netSalary: net,
    };
  });

  return NextResponse.json({ monthKey, preview, slabs });
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("salaries", "create");
  if ("error" in auth) return auth.error;

  try {
    const { monthKey, lines } = await req.json();
    if (!monthKey || !Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json(
        { error: "Month and employee payroll lines are required." },
        { status: 400 }
      );
    }

    const [slabs, allEmps] = await Promise.all([
      db.select().from(taxSlabs).orderBy(asc(taxSlabs.minIncome)),
      db
        .select({
          id: employees.id,
          paymentMode: employees.paymentMode,
          bankName: employees.bankName,
          bankAccountNo: employees.bankAccountNo,
        })
        .from(employees),
    ]);

    let totalGross = 0;
    let totalTax = 0;
    let totalDeductions = 0;
    let totalNet = 0;

    const computedLines = lines.map((l: Record<string, unknown>) => {
      const basic = Number(l.basicSalary || 0);
      const allowances = Number(l.allowances || 0);
      const otherDed = Number(l.otherDeductions || 0);
      const loanDed = Number(l.loanDeduction || 0);
      const advDed = Number(l.advanceDeduction || 0);
      const gross = basic + allowances;
      const tax =
        l.taxAmount !== undefined
          ? Number(l.taxAmount)
          : calcMonthlyTax(gross, slabs);
      const net = Math.max(0, gross - tax - otherDed - loanDed - advDed);

      totalGross += gross;
      totalTax += tax;
      totalDeductions += otherDed + loanDed + advDed;
      totalNet += net;

      const empRecord = allEmps.find((emp) => emp.id === Number(l.employeeId));
      const mode = String(l.paymentMode ?? empRecord?.paymentMode ?? "cash") === "bank" ? "bank" : "cash";
      return {
        employeeId: Number(l.employeeId),
        paymentMode: mode,
        bankName: String(l.bankName ?? empRecord?.bankName ?? ""),
        bankAccountNo: String(l.bankAccountNo ?? empRecord?.bankAccountNo ?? ""),
        basic,
        allowances,
        otherDed,
        otherDedDesc: String(l.otherDeductionDesc || ""),
        tax,
        loanDed,
        advDed,
        gross,
        net,
      };
    });

    // Post Payroll BPV voucher
    const salExp = await findAccountByCode("5100");
    const taxPay = await findAccountByCode("2300");
    const bankAcc = await findAccountByCode("1010");

    let voucher = null;
    if (salExp && bankAcc && totalGross > 0) {
      const vLines = [
        {
          accountId: salExp.id,
          debit: totalGross,
          credit: 0,
          narration: `Gross salaries for ${monthKey}`,
        },
        ...(totalTax > 0 && taxPay
          ? [
              {
                accountId: taxPay.id,
                debit: 0,
                credit: totalTax,
                narration: `Withholding tax for ${monthKey}`,
              },
            ]
          : []),
        {
          accountId: bankAcc.id,
          debit: 0,
          credit: Number((totalGross - totalTax).toFixed(2)),
          narration: `Net payroll & deductions settlement for ${monthKey}`,
        },
      ];
      voucher = await createVoucher({
        voucherType: "BPV",
        voucherDate: new Date().toISOString().slice(0, 10),
        narration: `Monthly Payroll Run (${monthKey})`,
        sourceModule: "salaries",
        createdBy: auth.user.fullName,
        lines: vLines,
      });
    }

    const [run] = await db
      .insert(salaryRuns)
      .values({
        monthKey,
        monthLabel: monthKey,
        totalGross: totalGross.toFixed(2),
        totalTax: totalTax.toFixed(2),
        totalDeductions: totalDeductions.toFixed(2),
        totalNet: totalNet.toFixed(2),
        employeeCount: computedLines.length,
        status: "Posted",
        voucherId: voucher?.id ?? null,
        createdBy: auth.user.fullName,
      })
      .returning();

    for (const c of computedLines) {
      await db.insert(salarySlips).values({
        runId: run.id,
        employeeId: c.employeeId,
        basicSalary: c.basic.toFixed(2),
        allowances: c.allowances.toFixed(2),
        otherDeductions: c.otherDed.toFixed(2),
        otherDeductionDesc: c.otherDedDesc,
        taxAmount: c.tax.toFixed(2),
        loanDeduction: c.loanDed.toFixed(2),
        advanceDeduction: c.advDed.toFixed(2),
        grossSalary: c.gross.toFixed(2),
        netSalary: c.net.toFixed(2),
        paymentMode: c.paymentMode,
        bankName: c.bankName,
        bankAccountNo: c.bankAccountNo,
        status: "Paid",
      });
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "salaries",
      action: "create",
      recordId: String(run.id),
      summary: `Generated Payroll ${monthKey} for ${computedLines.length} employees (Net PKR ${totalNet.toLocaleString()})`,
    });

    return NextResponse.json({ run, voucher }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Payroll generation failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
