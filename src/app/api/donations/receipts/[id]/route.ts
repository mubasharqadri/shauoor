import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  donationReceipts,
  donationReceiptLines,
  donationDistributions,
  donors,
  vouchers, disbursementLines,disbursementBatches,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import {
  normalizePurpose,
  postReceiptVoucher,
  resolveNgoShare,
  rewriteReceiptLines,
} from "@/lib/receipts";
import { eq,and,ne } from "drizzle-orm";
import { validDate } from "@/lib/financial-validation";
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
        purpose: donationReceipts.purpose,
        adminSharePercent: donationReceipts.adminSharePercent,
        adminShareAmount: donationReceipts.adminShareAmount,
        programAmount: donationReceipts.programAmount,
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

async function receiptHasPayments(id:number){const [row]=await db.select({id:disbursementLines.id}).from(disbursementLines).innerJoin(disbursementBatches,eq(disbursementLines.batchId,disbursementBatches.id)).where(and(eq(disbursementLines.receiptId,id),ne(disbursementBatches.status,"cancelled"))).limit(1);return !!row;}

async function PATCHHandler(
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

    if(existing.status==="cancelled")return NextResponse.json({row:existing});
    if(await receiptHasPayments(numId))return NextResponse.json({error:"Cancel linked disbursements before cancelling this receipt."},{status:409});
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

  if(existing.status==="cancelled")return NextResponse.json({error:"Cancelled receipts cannot be edited or reposted."},{status:409});
  /* --------------------------- re-post a voucher --------------------------- */
  if (body.action === "repost-voucher") {
    if(existing.voucherId){const [v]=await db.select().from(vouchers).where(eq(vouchers.id,existing.voucherId));if(v?.status==="posted")return NextResponse.json({row:existing,warning:"Voucher is already posted."});}
    const [donor] = await db
      .select()
      .from(donors)
      .where(eq(donors.id, existing.donorId))
      .limit(1);
    if (!donor) {
      return NextResponse.json({ error: "Donor of this receipt no longer exists." }, { status: 400 });
    }

    const result = await postReceiptVoucher({
      receiptId:existing.id,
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
      purpose: existing.purpose,
      adminShareAmount: Number(existing.adminShareAmount || 0),
      programAmount: Number(existing.programAmount || 0),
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

  if(await receiptHasPayments(numId))return NextResponse.json({error:"Reconcile or cancel linked disbursements before editing this receipt."},{status:409});
  /* ------------------------------- full edit ------------------------------- */
  try {
    const donorId = body.donorId ? Number(body.donorId) : existing.donorId;
    const [donor] = await db.select().from(donors).where(eq(donors.id, donorId)).limit(1);
    if (!donor) {
      return NextResponse.json({ error: "Selected donor not found." }, { status: 404 });
    }

    const receiptDate = body.receiptDate ? String(body.receiptDate) : existing.receiptDate;
    const donationDate = body.donationDate ? String(body.donationDate) : existing.donationDate;
    validDate(receiptDate);validDate(donationDate);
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

    const purpose =
      body.purpose !== undefined ? normalizePurpose(body.purpose) : normalizePurpose(existing.purpose);
    const adminSharePercent =
      body.adminSharePercent !== undefined
        ? Number(body.adminSharePercent)
        : Number(existing.adminSharePercent || 0);

    const inputLines = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
    const hasLines = inputLines.length > 0;

    // A programme receipt cannot be left without beneficiary lines; a core
    // (NGO operations) receipt must never carry them.
    if (purpose === "Program" && !hasLines) {
      return NextResponse.json(
        { error: "Please add at least one receipt detail line." },
        { status: 400 }
      );
    }

    if (purpose === "Program" && adminSharePercent >= 100) {
      return NextResponse.json(
        {
          error:
            "The NGO share cannot be 100% on a programme donation. Use purpose “NGO Operations” for core funding instead.",
        },
        { status: 400 }
      );
    }

    const scheduleSignature = (rows: Array<Record<string, unknown>>) =>
      JSON.stringify(
        rows
          .map((row) => [Number(row.doneeId || 0), Number(row.amount || 0), String(row.fromDate || ""), String(row.toDate || "")])
          .sort()
      );

    const existingLines = await db
      .select()
      .from(donationReceiptLines)
      .where(eq(donationReceiptLines.receiptId, numId));

    const headerLevelTotal =
      purpose === "NGO Operations"
        ? Number(body.amount !== undefined ? body.amount : existing.totalAmount) || 0
        : Number(
            inputLines.reduce((sum, line) => sum + Number(line.amount || 0), 0).toFixed(2)
          );

    const share = resolveNgoShare({
      totalAmount: headerLevelTotal,
      adminSharePercent,
      purpose,
    });

    const linesChanged =
      purpose !== normalizePurpose(existing.purpose) ||
      adminSharePercent !== Number(existing.adminSharePercent || 0) ||
      scheduleSignature(inputLines) !== scheduleSignature(existingLines as unknown as Array<Record<string, unknown>>);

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
          purpose: share.purpose,
          adminSharePercent: share.percent.toFixed(2),
          adminShareAmount: share.adminShare.toFixed(2),
          programAmount: share.program.toFixed(2),
        })
        .where(eq(donationReceipts.id, numId))
        .returning();

      // The schedule is rebuilt on every save: that is what makes the auto-split
      // editable month by month (and keeps the schedule aligned when the total
      // or the NGO share changes).
      const rewritten = await rewriteReceiptLines(tx, {
        receiptId: numId,
        donorId: donor.id,
        costCenterId,
        receiptDate,
        lines: inputLines,
        purpose: share.purpose,
        adminSharePercent: share.percent,
        amount: headerLevelTotal,
      });

      const [withTotal] = await tx
        .update(donationReceipts)
        .set({ totalAmount: rewritten.totalAmount.toFixed(2) })
        .where(eq(donationReceipts.id, numId))
        .returning();

      return { updated: withTotal ?? header, totalAmount: rewritten.totalAmount };
    });

    // Month amounts are not posted to the ledger — only `totalAmount` is — so
    // reshaping the schedule never forces a voucher re-post.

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

    if (voucherRelevantChanged || !existing.voucherId) {
      if (existing.voucherId) {
        await db
          .update(vouchers)
          .set({ status: "cancelled" })
          .where(eq(vouchers.id, existing.voucherId));
      }

      const posted = await postReceiptVoucher({
        receiptId:updated.id,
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
        purpose: share.purpose,
        adminShareAmount: share.adminShare,
        programAmount: share.program,
      });

      warning = posted.warning;
      if(!posted.voucher)throw new Error("Receipt edit rolled back: voucher could not be posted.");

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

async function DELETEHandler(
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

  if(await receiptHasPayments(numId))return NextResponse.json({error:"Cancel linked disbursements before deleting a receipt."},{status:409});
  if(existing.status!=="cancelled"&&existing.voucherId)return NextResponse.json({error:"Cancel this posted receipt instead of deleting it."},{status:409});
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

export const PATCH=financialRoute(PATCHHandler);

export const DELETE=financialRoute(DELETEHandler);
