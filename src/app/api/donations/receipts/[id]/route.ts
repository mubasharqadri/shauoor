import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { donationReceipts, vouchers } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  const body = await req.json();

  if (body.action === "cancel") {
    const auth = await requireAccess("receipts", "cancel");
    if ("error" in auth) return auth.error;

    const [existing] = await db
      .select()
      .from(donationReceipts)
      .where(eq(donationReceipts.id, numId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const [updated] = await db
      .update(donationReceipts)
      .set({ status: "cancelled" })
      .where(eq(donationReceipts.id, numId))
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
      module: "receipts",
      action: "cancel",
      recordId: String(numId),
      summary: `Cancelled Receipt ${existing.receiptNo} and linked voucher ${existing.voucherNo}`,
      changes: diffRows(
        existing as unknown as Record<string, unknown>,
        updated as unknown as Record<string, unknown>
      ),
    });
    return NextResponse.json({ row: updated });
  }

  const auth = await requireAccess("receipts", "edit");
  if ("error" in auth) return auth.error;

  const [existing] = await db
    .select()
    .from(donationReceipts)
    .where(eq(donationReceipts.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  const [updated] = await db
    .update(donationReceipts)
    .set({
      remarks: body.remarks ?? existing.remarks,
      instrumentNo: body.instrumentNo ?? existing.instrumentNo,
      instrumentDate: body.instrumentDate ?? existing.instrumentDate,
    })
    .where(eq(donationReceipts.id, numId))
    .returning();

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "receipts",
    action: "update",
    recordId: String(numId),
    summary: `Updated Receipt ${existing.receiptNo}`,
    changes: diffRows(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>
    ),
  });
  return NextResponse.json({ row: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("receipts", "delete");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const numId = Number(id);

  const [existing] = await db
    .select()
    .from(donationReceipts)
    .where(eq(donationReceipts.id, numId))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  await db.delete(donationReceipts).where(eq(donationReceipts.id, numId));
  if (existing.voucherId) {
    await db.update(vouchers).set({ status: "cancelled" }).where(eq(vouchers.id, existing.voucherId));
  }

  await logAudit({
    userId: auth.user.userId,
    userName: auth.user.fullName,
    module: "receipts",
    action: "delete",
    recordId: String(numId),
    summary: `Deleted Receipt ${existing.receiptNo}`,
    changes: diffRows(existing as unknown as Record<string, unknown>, null),
  });
  return NextResponse.json({ ok: true });
}
