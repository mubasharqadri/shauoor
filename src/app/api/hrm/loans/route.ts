import { moneyCents } from "@/lib/financial-validation";
import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employeeLoans, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { createVoucher, findAccountByCode } from "@/lib/posting";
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
  const auth = await requireAccess("loans", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["employeeName", "status", "amount", "startDate", "remainingAmount"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status"],
    });

    const where = combine([
      containsSearch(params.q, [employees.fullName, employees.code, employeeLoans.status, employeeLoans.startDate]),
      params.filters.status ? exactFilter(employeeLoans.status, params.filters.status) : undefined,
    ]);

    const sortColumn =
      params.sortKey === "employeeName" ? employees.fullName :
      params.sortKey === "status" ? employeeLoans.status :
      params.sortKey === "amount" ? employeeLoans.amount :
      params.sortKey === "startDate" ? employeeLoans.startDate :
      params.sortKey === "remainingAmount" ? employeeLoans.remainingAmount :
      employeeLoans.id;

    const { limit, offset } = pageWindow(params);

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          id: employeeLoans.id,
          employeeId: employeeLoans.employeeId,
          employeeName: employees.fullName,
          employeeCode: employees.code,
          employeeSalary: employees.salary,
          amount: employeeLoans.amount,
          installments: employeeLoans.installments,
          startDate: employeeLoans.startDate,
          monthlyDeduction: employeeLoans.monthlyDeduction,
          paidAmount: employeeLoans.paidAmount,
          remainingAmount: employeeLoans.remainingAmount,
          status: employeeLoans.status,
          approvedBy: employeeLoans.approvedBy,
          approvedAt: employeeLoans.approvedAt,
          voucherId: employeeLoans.voucherId,
          voucherNo: employeeLoans.voucherNo,
        })
        .from(employeeLoans)
        .innerJoin(employees, eq(employeeLoans.employeeId, employees.id))
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db
        .select({ value: count() })
        .from(employeeLoans)
        .innerJoin(employees, eq(employeeLoans.employeeId, employees.id))
        .where(where),
    ]);

    return NextResponse.json(
      buildListResult(rows, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET loans error:");
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch records.") },
      { status: 500 }
    );
  }
}


async function POSTHandler(req: NextRequest) {
  const auth = await requireAccess("loans", "create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const empId = Number(body.employeeId);
    const amount = moneyCents(body.amount,"Loan amount",true)/100;
    const installments = Number(body.installments || 6);

    const [emp] = await db.select().from(employees).where(eq(employees.id, empId)).limit(1);
    if (!emp) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    if (emp.status === "Probation") {
      return NextResponse.json(
        { error: "Policy violation: Employees on Probation are not eligible for staff loans." },
        { status: 400 }
      );
    }

    if (!Number.isSafeInteger(installments)||installments < 1 || installments > 12) {
      return NextResponse.json(
        { error: "Policy violation: Loan installments must be between 1 and 12 months." },
        { status: 400 }
      );
    }

    const activeLoans = await db
      .select()
      .from(employeeLoans)
      .where(eq(employeeLoans.employeeId, empId));
    const currentActive = activeLoans.filter((l) => l.status === "Active");

    if (currentActive.length >= 2) {
      return NextResponse.json(
        { error: "Policy violation: Employee already has the maximum of 2 active loans." },
        { status: 400 }
      );
    }

    const salary = Number(emp.salary || 0);
    const maxCap = salary * 3;
    const existingRemaining = currentActive.reduce(
      (s, l) => s + Number(l.remainingAmount || 0),
      0
    );

    if (existingRemaining + amount > maxCap) {
      return NextResponse.json(
        {
          error: `Policy violation: Combined loans (PKR ${(
            existingRemaining + amount
          ).toLocaleString()}) exceed the 3-month salary cap of PKR ${maxCap.toLocaleString()}.`,
        },
        { status: 400 }
      );
    }

    const monthlyDeduction = Math.round((amount / installments) * 100) / 100;
    const loanAcc = await findAccountByCode("1210");
    const bankAcc = await findAccountByCode("1010");

    if(!loanAcc||!bankAcc)throw new Error("Configure loan and bank accounts before disbursing.");
    let voucher = null;
    if (loanAcc && bankAcc) {
      voucher = await createVoucher({
        voucherType: "BPV",
        voucherDate: body.startDate || new Date().toISOString().slice(0, 10),
        narration: `Staff loan disbursed to ${emp.fullName} (${installments} installments)`,
        sourceModule: "loans",
        createdBy: auth.user.fullName,
        lines: [
          {
            accountId: loanAcc.id,
            debit: amount,
            credit: 0,
            narration: `Employee loan to ${emp.fullName}`,
          },
          {
            accountId: bankAcc.id,
            debit: 0,
            credit: amount,
            narration: `Bank disbursement for staff loan`,
          },
        ],
      });
    }

    const [created] = await db
      .insert(employeeLoans)
      .values({
        employeeId: empId,
        amount: amount.toFixed(2),
        installments,
        startDate: body.startDate || new Date().toISOString().slice(0, 10),
        monthlyDeduction: monthlyDeduction.toFixed(2),
        paidAmount: "0.00",
        remainingAmount: amount.toFixed(2),
        status: "Active",
        approvedBy: auth.user.fullName,
        approvedAt: new Date(),
        voucherId: voucher?.id ?? null,
        voucherNo: voucher?.voucherNo || "",
      })
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "loans",
      action: "create",
      recordId: String(created.id),
      summary: `Issued Loan PKR ${amount} to ${emp.fullName} (${installments} months)`,
    });

    return NextResponse.json({ row: created }, { status: 201 });
  } catch (err) {
    const msg = toUserMessage(err,"Failed to create loan");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export const POST=financialRoute(POSTHandler);
