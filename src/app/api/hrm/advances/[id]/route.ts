import { moneyCents } from "@/lib/financial-validation";
import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { employeeAdvances, employees } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import { logAudit, diffRows } from "@/lib/audit";
import { eq } from "drizzle-orm";

/** One advance with its employee, for the view / edit dialog. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("advances", "view");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const [row] = await db
    .select({
      id: employeeAdvances.id,
      employeeId: employeeAdvances.employeeId,
      employeeName: employees.fullName,
      designation: employees.designation,
      advanceType: employeeAdvances.advanceType,
      monthKey: employeeAdvances.monthKey,
      amount: employeeAdvances.amount,
      reason: employeeAdvances.reason,
      status: employeeAdvances.status,
      approvedBy: employeeAdvances.approvedBy,
      approvedAt: employeeAdvances.approvedAt,
      voucherNo: employeeAdvances.voucherNo,
      createdAt: employeeAdvances.createdAt,
    })
    .from(employeeAdvances)
    .leftJoin(employees, eq(employeeAdvances.employeeId, employees.id))
    .where(eq(employeeAdvances.id, Number(id)))
    .limit(1);

  if (!row) return NextResponse.json({ error: "Advance not found" }, { status: 404 });
  return NextResponse.json({ row });
}

async function PATCHHandler(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("advances", "edit");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "");

  const [adv] = await db
    .select()
    .from(employeeAdvances)
    .where(eq(employeeAdvances.id, numId))
    .limit(1);
  if (!adv) {
    return NextResponse.json({ error: "Advance not found" }, { status: 404 });
  }

  if(adv.voucherId||adv.status==="Settled")return NextResponse.json({error:"A posted or settled advance cannot be modified directly."},{status:409});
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

    if(!advAcc||!cashAcc)throw new Error("Configure advance and cash accounts before approval.");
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

  /* ------------------------------- full edit ------------------------------- */
  if (action === "edit" || body.amount !== undefined || body.monthKey !== undefined) {
    if (adv.status === "Approved" && adv.voucherId) {
      return NextResponse.json(
        {
          error:
            "This advance is already approved and posted to the ledger. Change its status first, then edit the amount.",
        },
        { status: 400 }
      );
    }

    const [edited] = await db
      .update(employeeAdvances)
      .set({
        employeeId: body.employeeId ? Number(body.employeeId) : adv.employeeId,
        advanceType:
          body.advanceType === undefined ? adv.advanceType : String(body.advanceType),
        monthKey: body.monthKey === undefined ? adv.monthKey : String(body.monthKey),
        amount:
          body.amount === undefined ? adv.amount : (moneyCents(body.amount,"Advance amount",true)/100).toFixed(2),
        reason: body.reason === undefined ? adv.reason : String(body.reason ?? ""),
        status: adv.status,
      })
      .where(eq(employeeAdvances.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "advances",
      action: "edit",
      recordId: String(numId),
      summary: `Edited staff advance #${numId}`,
      changes: diffRows(
        adv as unknown as Record<string, unknown>,
        edited as unknown as Record<string, unknown>
      ),
    });

    return NextResponse.json({ row: edited });
  }

  const [updated] = await db
    .update(employeeAdvances)
    .set({ status: "Rejected", approvedBy: auth.user.fullName })
    .where(eq(employeeAdvances.id, numId))
    .returning();
  return NextResponse.json({ row: updated });
}

async function DELETEHandler(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("advances", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const [adv]=await db.select().from(employeeAdvances).where(eq(employeeAdvances.id,Number(id))).limit(1);
  if(!adv)return NextResponse.json({error:"Advance not found"},{status:404});
  if(adv.voucherId||adv.status==="Settled")return NextResponse.json({error:"Posted advances cannot be deleted."},{status:409});
  await db.delete(employeeAdvances).where(eq(employeeAdvances.id, Number(id)));
  return NextResponse.json({ ok: true });
}

export const PATCH=financialRoute(PATCHHandler);

export const DELETE=financialRoute(DELETEHandler);
