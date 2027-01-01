import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employeeLoans, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/** One loan with its employee, for the view / edit dialog. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("loans", "view");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const [row] = await db
    .select({
      id: employeeLoans.id,
      employeeId: employeeLoans.employeeId,
      employeeName: employees.fullName,
      designation: employees.designation,
      amount: employeeLoans.amount,
      installments: employeeLoans.installments,
      startDate: employeeLoans.startDate,
      monthlyDeduction: employeeLoans.monthlyDeduction,
      paidAmount: employeeLoans.paidAmount,
      remainingAmount: employeeLoans.remainingAmount,
      status: employeeLoans.status,
      approvedBy: employeeLoans.approvedBy,
      voucherNo: employeeLoans.voucherNo,
      createdAt: employeeLoans.createdAt,
    })
    .from(employeeLoans)
    .leftJoin(employees, eq(employeeLoans.employeeId, employees.id))
    .where(eq(employeeLoans.id, Number(id)))
    .limit(1);

  if (!row) return NextResponse.json({ error: "Loan not found" }, { status: 404 });
  return NextResponse.json({ row });
}

/**
 * Updates a loan.
 *
 * `{ status: "Settled" }` settles it, `{ remainingAmount }` records a recovery
 * and the full field set edits the loan itself; the monthly deduction and the
 * remaining balance are normalised so they always agree with the amount.
 */
async function PATCHHandler(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("loans", "edit");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const numId = Number(id);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const [existing] = await db
    .select()
    .from(employeeLoans)
    .where(eq(employeeLoans.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Loan not found" }, { status: 404 });
  }

  if(existing.voucherId)return NextResponse.json({error:"A posted loan is immutable. Recover through payroll or reconcile it through accounts."},{status:409});
  try {
    const isFieldEdit =
      body.amount !== undefined ||
      body.installments !== undefined ||
      body.startDate !== undefined;

    if (!isFieldEdit) {
      const [updated] = await db
        .update(employeeLoans)
        .set({
          status: String(body.status || "Settled"),
          ...(body.status === "Settled"
            ? { remainingAmount: "0.00" }
            : body.remainingAmount !== undefined
              ? { remainingAmount: Number(body.remainingAmount).toFixed(2) }
              : {}),
        })
        .where(eq(employeeLoans.id, numId))
        .returning();
      return NextResponse.json({ row: updated });
    }

    const amount = Number(body.amount ?? existing.amount) || 0;
    const installments = Number(body.installments ?? existing.installments) || 1;
    const paidAmount = Number(body.paidAmount ?? existing.paidAmount) || 0;
    const monthlyDeduction =
      body.monthlyDeduction !== undefined
        ? Number(body.monthlyDeduction) || 0
        : Math.round((amount / installments) * 100) / 100;
    const remainingAmount =
      body.remainingAmount !== undefined
        ? Number(body.remainingAmount) || 0
        : Math.max(0, amount - paidAmount);

    const [updated] = await db
      .update(employeeLoans)
      .set({
        employeeId: body.employeeId ? Number(body.employeeId) : existing.employeeId,
        amount: amount.toFixed(2),
        installments,
        startDate: body.startDate === undefined ? existing.startDate : String(body.startDate),
        monthlyDeduction: monthlyDeduction.toFixed(2),
        paidAmount: paidAmount.toFixed(2),
        remainingAmount: remainingAmount.toFixed(2),
        status:
          body.status !== undefined
            ? String(body.status)
            : remainingAmount <= 0
              ? "Settled"
              : existing.status,
      })
      .where(eq(employeeLoans.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "loans",
      action: "edit",
      recordId: String(numId),
      summary: `Edited employee loan #${numId}`,
      changes: diffRows(
        existing as unknown as Record<string, unknown>,
        updated as unknown as Record<string, unknown>
      ),
    });

    return NextResponse.json({ row: updated });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to update the loan.") },
      { status: 400 }
    );
  }
}

async function DELETEHandler(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("loans", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const [loan]=await db.select().from(employeeLoans).where(eq(employeeLoans.id,Number(id))).limit(1);
  if(!loan)return NextResponse.json({error:"Loan not found"},{status:404});
  if(loan.voucherId)return NextResponse.json({error:"Posted loans cannot be deleted."},{status:409});
  await db.delete(employeeLoans).where(eq(employeeLoans.id, Number(id)));
  return NextResponse.json({ ok: true });
}

export const PATCH=financialRoute(PATCHHandler);

export const DELETE=financialRoute(DELETEHandler);
