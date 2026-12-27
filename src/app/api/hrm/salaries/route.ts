import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { salaryRuns, salarySlips, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { asc, count, eq, inArray } from "drizzle-orm";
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
  const auth = await requireAccess("salaries", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["id", "monthKey", "status", "totalNet"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status"],
    });

    const where = combine([
      containsSearch(params.q, [salaryRuns.monthKey, salaryRuns.status]),
      params.filters.status
        ? exactFilter(salaryRuns.status, params.filters.status)
        : undefined,
    ]);

    const sortColumn =
      params.sortKey === "monthKey"
        ? salaryRuns.monthKey
        : params.sortKey === "status"
          ? salaryRuns.status
          : params.sortKey === "totalNet"
            ? salaryRuns.totalNet
            : salaryRuns.id;

    const { limit, offset } = pageWindow(params);

    const [runs, totalRows] = await Promise.all([
      db
        .select()
        .from(salaryRuns)
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db.select({ value: count() }).from(salaryRuns).where(where),
    ]);

    const runIds = runs.map((run) => run.id);
    const slips =
      runIds.length > 0
        ? await db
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
              paymentMode: salarySlips.paymentMode,
              bankName: salarySlips.bankName,
              bankAccountNo: salarySlips.bankAccountNo,
              remarks: salarySlips.remarks,
              designation: employees.designation,
              status: salarySlips.status,
            })
            .from(salarySlips)
            .innerJoin(employees, eq(salarySlips.employeeId, employees.id))
            .where(inArray(salarySlips.runId, runIds))
            .orderBy(asc(salarySlips.id))
        : [];

    const slipsByRun = new Map<number, typeof slips>();
    for (const slip of slips) {
      const list = slipsByRun.get(slip.runId) ?? [];
      list.push(slip);
      slipsByRun.set(slip.runId, list);
    }

    const enriched = runs.map((run) => ({
      ...run,
      slips: slipsByRun.get(run.id) ?? [],
    }));

    return NextResponse.json(
      buildListResult(enriched, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET salary runs error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch payroll runs.") },
      { status: 500 }
    );
  }
}

