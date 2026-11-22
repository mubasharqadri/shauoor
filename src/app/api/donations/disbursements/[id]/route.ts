import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { disbursementBatches, disbursementLines, vouchers } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  const body = await req.json();

  const [existing] = await db
    .select()
    .from(disbursementBatches)
    .where(eq(disbursementBatches.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Disbursement batch not found" }, { status: 404 });
  }

  if (body.action === "approve") {
    const auth = await requireAccess("disbursements", "edit");
    if ("error" in auth) return auth.error;

    const [updated] = await db
      .update(disbursementBatches)
      .set({
        status: "approved",
        approvedBy: auth.user.fullName,
        approvedAt: new Date(),
      })
      .where(eq(disbursementBatches.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "disbursements",
      action: "approve",
      recordId: String(numId),
      summary: `Approved Disbursement Batch ${existing.batchNo}`,
    });
    return NextResponse.json({ row: updated });
  }

  if (body.action === "pay") {
    const auth = await requireAccess("disbursements", "edit");
    if ("error" in auth) return auth.error;

    if (existing.status === "paid") {
      return NextResponse.json({ error: "Batch is already paid" }, { status: 400 });
    }

    const total = Number(existing.totalAmount || 0);
    const vType = existing.voucherType === "BPV" ? "BPV" : "CPV";
    const expAcc = await findAccountByCode("5000");
    const cashAcc = await findAccountByCode(vType === "CPV" ? "1000" : "1010");
    const lines = await db
      .select()
      .from(disbursementLines)
      .where(eq(disbursementLines.batchId, numId));

    let postedVoucher = null;
    if (expAcc && cashAcc && total > 0) {
      postedVoucher = await createVoucher({
        voucherType: vType,
        voucherDate: existing.batchDate,
        narration: `Disbursement batch ${existing.batchNo}: ${existing.title}`,
        sourceModule: "disbursements",
        sourceId: numId,
        createdBy: auth.user.fullName,
        lines: [
          {
            accountId: expAcc.id,
            debit: total,
            credit: 0,
            narration: existing.title,
            partnerType: lines[0]?.doneeId ? "donee" : "",
            partnerId: lines[0]?.doneeId ?? null,
            partnerName: lines[0]?.doneeName || "",
            costCenterId: existing.costCenterId,
          },
          {
            accountId: cashAcc.id,
            debit: 0,
            credit: total,
            narration: `Paid batch ${existing.batchNo}`,
            costCenterId: existing.costCenterId,
          },
        ],
      });
    }

    const [updated] = await db
      .update(disbursementBatches)
      .set({
        status: "paid",
        proceededBy: auth.user.fullName,
        proceededAt: new Date(),
        voucherId: postedVoucher?.id ?? null,
        voucherNo: postedVoucher?.voucherNo || "",
      })
      .where(eq(disbursementBatches.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "disbursements",
      action: "pay",
      recordId: String(numId),
      summary: `Marked Disbursement Batch ${existing.batchNo} Paid & posted ${postedVoucher?.voucherNo || ""}`,
      changes: diffRows(
        existing as unknown as Record<string, unknown>,
        updated as unknown as Record<string, unknown>
      ),
    });

    return NextResponse.json({ row: updated });
  }

  if (body.action === "cancel") {
    const auth = await requireAccess("disbursements", "cancel");
    if ("error" in auth) return auth.error;

    const [updated] = await db
      .update(disbursementBatches)
      .set({ status: "cancelled" })
      .where(eq(disbursementBatches.id, numId))
      .returning();

    if (existing.voucherId) {
      await db
        .update(vouchers)
        .set({ status: "cancelled" })
        .where(eq(vouchers.id, existing.voucherId));
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "disbursements",
      action: "cancel",
      recordId: String(numId),
      summary: `Cancelled Disbursement Batch ${existing.batchNo}`,
    });
    return NextResponse.json({ row: updated });
  }

  const auth = await requireAccess("disbursements", "edit");
  if ("error" in auth) return auth.error;
  const [updated] = await db
    .update(disbursementBatches)
    .set({
      title: body.title ?? existing.title,
      notes: body.notes ?? existing.notes,
    })
    .where(eq(disbursementBatches.id, numId))
    .returning();
  return NextResponse.json({ row: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("disbursements", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const numId = Number(id);
  const [existing] = await db
    .select()
    .from(disbursementBatches)
    .where(eq(disbursementBatches.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await db.delete(disbursementBatches).where(eq(disbursementBatches.id, numId));
  if (existing.voucherId) {
    await db.update(vouchers).set({ status: "cancelled" }).where(eq(vouchers.id, existing.voucherId));
  }
  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "disbursements",
    action: "delete",
    recordId: String(numId),
    summary: `Deleted Disbursement Batch ${existing.batchNo}`,
  });
  return NextResponse.json({ ok: true });
}
