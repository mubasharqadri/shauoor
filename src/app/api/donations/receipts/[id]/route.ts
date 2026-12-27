import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  donationReceipts,
  donationReceiptLines,
  donationDistributions,
  donors,
  vouchers,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { postReceiptVoucher, rewriteReceiptLines } from "@/lib/receipts";
import { eq } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/** Loads one receipt with its lines, distributions and donor, for editing. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("receipts", "view");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);

  try {
    const [receipt] = await db
      .select({
        id: donationReceipts.id,
        receiptNo: donationReceipts.receiptNo,
        receiptDate: donationReceipts.receiptDate,
        donationDate: donationReceipts.donationDate,
        donorId: donationReceipts.donorId,
        donorName: donors.name,
        donorMembershipNo: donors.membershipNo,
        donorPhone: donors.mobile,
        donorEmail: donors.email,
        restrictFund: donationReceipts.restrictFund,
        costCenterId: donationReceipts.costCenterId,
        instrumentNo: donationReceipts.instrumentNo,
        instrumentDate: donationReceipts.instrumentDate,
        voucherType: donationReceipts.voucherType,
        voucherId: donationReceipts.voucherId,
        voucherNo: donationReceipts.voucherNo,
        totalAmount: donationReceipts.totalAmount,
        remarks: donationReceipts.remarks,
        status: donationReceipts.status,
      })
      .from(donationReceipts)
      .leftJoin(donors, eq(donationReceipts.donorId, donors.id))
      .where(eq(donationReceipts.id, numId))
      .limit(1);

    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const [lines, distributions] = await Promise.all([
      db.select().from(donationReceiptLines).where(eq(donationReceiptLines.receiptId, numId)),
      db
        .select()
        .from(donationDistributions)
        .where(eq(donationDistributions.receiptId, numId)),
    ]);

    return NextResponse.json({ row: { ...receipt, lines, distributions } });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to load the receipt.") },
      { status: 500 }
    );
  }
}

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

  /* --------------------------- re-post a voucher --------------------------- */
  if (body.action === "repost-voucher") {
    const [donor] = await db
      .select()
      .from(donors)
      .where(eq(donors.id, existing.donorId))
      .limit(1);
    if (!donor) {
      return NextResponse.json({ error: "Donor of this receipt no longer exists." }, { status: 400 });
    }

    const result = await postReceiptVoucher({
      receiptNo: existing.receiptNo,
      receiptDate: existing.receiptDate,
      donationDate: existing.donationDate,
      voucherType: existing.voucherType,
      donorId: donor.id,
      donorName: donor.name,
      donorType: donor.donorType,
      totalAmount: Number(existing.totalAmount || 0),
      costCenterId: existing.costCenterId,
      createdBy: auth.user.fullName,
    });

    if (!result.voucher) {
      return NextResponse.json({ error: result.warning || "Voucher could not be posted." }, { status: 400 });
    }

    const [updated] = await db
      .update(donationReceipts)
      .set({ voucherId: result.voucher.id, voucherNo: result.voucher.voucherNo })
      .where(eq(donationReceipts.id, numId))
      .returning();

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "receipts",
      action: "edit",
      recordId: String(numId),
      summary: `Posted voucher ${result.voucher.voucherNo} for Receipt ${existing.receiptNo}`,
    });

    return NextResponse.json({ row: updated, warning: "" });
  }

  /* ------------------------------- full edit ------------------------------- */
  try {
    const donorId = body.donorId ? Number(body.donorId) : existing.donorId;
    const [donor] = await db.select().from(donors).where(eq(donors.id, donorId)).limit(1);
    if (!donor) {
      return NextResponse.json({ error: "Selected donor not found." }, { status: 404 });
    }

    const receiptDate = body.receiptDate ? String(body.receiptDate) : existing.receiptDate;
    const donationDate = body.donationDate ? String(body.donationDate) : existing.donationDate;
    const voucherType = body.voucherType
      ? String(body.voucherType) === "CRV"
        ? "CRV"
        : "BRV"
      : existing.voucherType;
    const costCenterId = body.costCenterId !== undefined
      ? body.costCenterId
        ? Number(body.costCenterId)
        : null
      : existing.costCenterId;

    const hasLines = Array.isArray(body.lines) && body.lines.length > 0;
    const linesChanged =
      hasLines &&
      JSON.stringify(
        (body.lines as Array<Record<string, unknown>>).map((line) => [
          Number(line.doneeId || 0),
          Number(line.amount || 0),
          String(line.fromDate || ""),
          String(line.toDate || ""),
          String(line.category || ""),
        ])
      ) !==
        JSON.stringify(
          (
            await db
              .select()
              .from(donationReceiptLines)
              .where(eq(donationReceiptLines.receiptId, numId))
          ).map((line) => [
            Number(line.doneeId || 0),
            Number(line.amount || 0),
            String(line.fromDate || ""),
            String(line.toDate || ""),
            String(line.category || ""),
          ])
        );

    const { updated, totalAmount } = await db.transaction(async (tx) => {
      const [header] = await tx
        .update(donationReceipts)
        .set({
          receiptDate,
          donationDate,
          donorId: donor.id,
          restrictFund:
            body.restrictFund === undefined ? existing.restrictFund : Boolean(body.restrictFund),
          costCenterId,
          instrumentNo: body.instrumentNo ?? existing.instrumentNo,
          instrumentDate: body.instrumentDate ?? existing.instrumentDate,
          voucherType,
          remarks: body.remarks ?? existing.remarks,
        })
        .where(eq(donationReceipts.id, numId))
        .returning();

      let total = Number(existing.totalAmount || 0);

      if (hasLines) {
        const rewritten = await rewriteReceiptLines(tx, {
          receiptId: numId,
          donorId: donor.id,
          costCenterId,
          receiptDate,
          lines: body.lines,
        });
        total = rewritten.totalAmount;

        const [withTotal] = await tx
          .update(donationReceipts)
          .set({ totalAmount: total.toFixed(2) })
          .where(eq(donationReceipts.id, numId))
          .returning();
        return { updated: withTotal ?? header, totalAmount: total };
      }

      return { updated: header, totalAmount: total };
    });

    // The voucher follows the receipt: cancel the old one (if any) and re-post so
    // the ledger always matches the receipt, even after an edit.
    let warning = "";
    const voucherRelevantChanged =
      linesChanged ||
      donor.id !== existing.donorId ||
      Number(totalAmount.toFixed(2)) !== Number(Number(existing.totalAmount || 0).toFixed(2)) ||
      receiptDate !== existing.receiptDate ||
      voucherType !== existing.voucherType ||
      costCenterId !== existing.costCenterId;

    if (voucherRelevantChanged) {
      if (existing.voucherId) {
        await db
          .update(vouchers)
          .set({ status: "cancelled" })
          .where(eq(vouchers.id, existing.voucherId));
      }

      const posted = await postReceiptVoucher({
        receiptNo: updated.receiptNo,
        receiptDate,
        donationDate,
        voucherType,
        donorId: donor.id,
        donorName: donor.name,
        donorType: donor.donorType,
        totalAmount,
        costCenterId,
        createdBy: auth.user.fullName,
      });

      warning = posted.warning;

      if (posted.voucher) {
        const [withVoucher] = await db
          .update(donationReceipts)
          .set({ voucherId: posted.voucher.id, voucherNo: posted.voucher.voucherNo })
          .where(eq(donationReceipts.id, numId))
          .returning();
        await logAudit({
          userId: auth.user.userId,
          userName: auth.user.fullName,
          module: "receipts",
          action: "edit",
          recordId: String(numId),
          summary: `Re-posted voucher ${posted.voucher.voucherNo} after editing Receipt ${updated.receiptNo}`,
        });
        return NextResponse.json({ row: withVoucher, warning });
      }

      const [cleared] = await db
        .update(donationReceipts)
        .set({ voucherId: null, voucherNo: "" })
        .where(eq(donationReceipts.id, numId))
        .returning();
      return NextResponse.json({ row: cleared, warning });
    }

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

    return NextResponse.json({ row: updated, warning });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to update the receipt.") },
      { status: 400 }
    );
  }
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

  await db.delete(donationDistributions).where(eq(donationDistributions.receiptId, numId));
  await db.delete(donationReceiptLines).where(eq(donationReceiptLines.receiptId, numId));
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
