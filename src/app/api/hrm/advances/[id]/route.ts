import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employeeAdvances, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import { logAudit } from "@/lib/audit";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("advances", "edit");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  const { action } = await req.json();

  const [adv] = await db
    .select()
    .from(employeeAdvances)
    .where(eq(employeeAdvances.id, numId))
    .limit(1);
  if (!adv) {
    return NextResponse.json({ error: "Advance not found" }, { status: 404 });
  }

  if (action === "approve") {
    if (adv.status === "Approved") {
      return NextResponse.json({ error: "Already approved" }, { status: 400 });
    }
    const [emp] = await db
      .select()
      .from(employees)
      .where(eq(employees.id, adv.employeeId))
      .limit(1);

    const advAcc = await findAccountByCode("1200");
    const cashAcc = await findAccountByCode("1000");

    let voucher = null;
    if (advAcc && cashAcc) {
      voucher = await createVoucher({
        voucherType: "CPV",
        voucherDate: new Date().toISOString().slice(0, 10),
        narration: `Staff salary advance approved for ${emp?.fullName || "Employee"}`,
        sourceModule: "advances",
        sourceId: numId,
        createdBy: auth.user.fullName,
        lines: [
          {
            accountId: advAcc.id,
            debit: Number(adv.amount),
            credit: 0,
            narration: `Advance to ${emp?.fullName || "Employee"} (${adv.monthKey})`,
          },
          {
            accountId: cashAcc.id,
            debit: 0,
            credit: Number(adv.amount),
            narration: `Cash paid for staff advance`,
          },
        ],
      });
    }

    const [updated] = await db
      .update(employeeAdvances)
      .set({
        status: "Approved",
        approvedBy: auth.user.fullName,
        approvedAt: new Date(),
        voucherId: voucher?.id ?? null,
        voucherNo: voucher?.voucherNo || "",
      })
      .where(eq(employeeAdvances.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "advances",
      action: "approve",
      recordId: String(numId),
      summary: `Approved advance #${numId} & posted ${voucher?.voucherNo || ""}`,
    });

    return NextResponse.json({ row: updated });
  }

  const [updated] = await db
    .update(employeeAdvances)
    .set({ status: "Rejected", approvedBy: auth.user.fullName })
    .where(eq(employeeAdvances.id, numId))
    .returning();
  return NextResponse.json({ row: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("advances", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  await db.delete(employeeAdvances).where(eq(employeeAdvances.id, Number(id)));
  return NextResponse.json({ ok: true });
}
