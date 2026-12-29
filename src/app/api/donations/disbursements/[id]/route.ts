import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { disbursementBatches, disbursementLines, vouchers } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import {
  attachLineReferences,
  pickMonth,
  receiptSchedules,
  resolveDisbursementLines,
  syncDisbursedAmounts,
  type ResolvedDisbursementLine,
} from "@/lib/disbursements";
import { eq } from "drizzle-orm";
import { toUserMessage } from "@/lib/api-errors";

/** Receipts touched by a batch (needed to refresh what is still open). */
async function batchReceiptIds(batchId: number): Promise<number[]> {
  const rows = await db
    .select({ receiptId: disbursementLines.receiptId })
    .from(disbursementLines)
    .where(eq(disbursementLines.batchId, batchId));
  return rows
    .map((row) => Number(row.receiptId ?? 0))
    .filter((id) => Number.isFinite(id) && id > 0);
}

/** One batch with its lines — used by the view/edit dialogs. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAccess("disbursements", "view");
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const numId = Number(id);

  try {
    const [batch] = await db
      .select()
      .from(disbursementBatches)
      .where(eq(disbursementBatches.id, numId))
      .limit(1);
    if (!batch) {
      return NextResponse.json({ error: "Disbursement batch not found" }, { status: 404 });
    }
    const lines = await db
      .select()
      .from(disbursementLines)
      .where(eq(disbursementLines.batchId, numId))
      .orderBy(disbursementLines.id);

    const scheduleMap = await receiptSchedules(
      lines.map((line) => Number(line.receiptId ?? 0))
    );
    const months: Record<string, unknown> = {};
    for (const [receiptId, list] of scheduleMap.entries()) months[String(receiptId)] = list;

    return NextResponse.json({ row: { ...batch, lines }, months });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to load the disbursement batch.") },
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

    // Paid money is now part of each month's release: keep the donor-facing
    // schedule (and the receipts' “how much is still open”) in step.
    await syncDisbursedAmounts(
      lines.map((line) => Number(line.receiptId ?? 0)).filter((receiptId) => receiptId > 0)
    );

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

    await syncDisbursedAmounts(await batchReceiptIds(numId));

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

  /* ------------------------------- full edit ------------------------------- *
   * Lets the operator change the batch header and its beneficiary lines, and —
   * the reason this exists — attach or fix the donor / donation-receipt
   * references of an already imported membership list.
   * ------------------------------------------------------------------------ */
  if (body.action === "update" || Array.isArray(body.lines)) {
    if (existing.status === "paid") {
      return NextResponse.json(
        { error: "A paid batch cannot be edited. Cancel it and create a new one." },
        { status: 400 }
      );
    }

    try {
      const rawLines: Array<Record<string, unknown>> | null = Array.isArray(body.lines)
        ? (body.lines as Array<Record<string, unknown>>)
        : null;
      let lines: ResolvedDisbursementLine[] | null = null;
      let unresolved: Array<{ reference: string; reason: string }> = [];

      if (rawLines) {
        // Rows may arrive as raw membership references (attach-after-upload) or
        // as fully referenced lines taken from the editor.
        const needsResolution = rawLines.some(
          (line) => !line.donorId && (line.membershipNo || line.cnic)
        );

        if (needsResolution) {
          const resolved = await resolveDisbursementLines(rawLines);
          lines = resolved.lines;
          unresolved = resolved.unresolved;
        } else {
          lines = await attachLineReferences(
            rawLines.map((line) => ({
              membershipNo: String(line.membershipNo ?? ""),
              donorId: Number(line.donorId ?? 0),
              donorName: String(line.donorName ?? ""),
              receiptId: line.receiptId ? Number(line.receiptId) : null,
              receiptNo: String(line.receiptNo ?? ""),
              receiptDate: String(line.receiptDate ?? ""),
              doneeId: line.doneeId ? Number(line.doneeId) : null,
              doneeName: String(line.doneeName ?? ""),
              doneeCategory: String(line.doneeCategory ?? ""),
              paidAmount: Number(line.paidAmount ?? 0),
              programName: String(line.programName ?? ""),
              remarks: String(line.remarks ?? ""),
              instrumentNo: String(line.instrumentNo ?? ""),
              instrumentDate: String(line.instrumentDate ?? ""),
              monthKey: String(line.monthKey ?? ""),
            }))
          );
        }
      }

      const totalAmount = lines
        ? lines.reduce((sum, line) => sum + Number(line.paidAmount || 0), 0)
        : Number(existing.totalAmount || 0);

      const [updated] = await db
        .update(disbursementBatches)
        .set({
          title: body.title ?? existing.title,
          notes: body.notes ?? existing.notes,
          batchDate: body.batchDate ?? existing.batchDate,
          voucherType:
            body.voucherType === undefined
              ? existing.voucherType
              : String(body.voucherType) === "BPV"
                ? "BPV"
                : "CPV",
          costCenterId:
            body.costCenterId === undefined
              ? existing.costCenterId
              : body.costCenterId
                ? Number(body.costCenterId)
                : null,
          totalAmount: totalAmount.toFixed(2),
        })
        .where(eq(disbursementBatches.id, numId))
        .returning();

      if (lines) {
        // Every line must settle a real month of its receipt's schedule. When a
        // month was not supplied the earliest month with money left is used, so
        // an old workflow (membership list only) keeps working unchanged.
        const scheduleMap = await receiptSchedules(
          lines.map((line) => Number(line.receiptId ?? 0))
        );
        for (const line of lines) {
          if (!line.receiptId) {
            line.monthKey = "";
            continue;
          }
          const month = pickMonth(scheduleMap.get(Number(line.receiptId)), line.monthKey);
          line.monthKey = month?.monthKey ?? "";
          if (month && !line.paidAmount) line.paidAmount = month.remaining;
        }

        await db.delete(disbursementLines).where(eq(disbursementLines.batchId, numId));
        if (lines.length > 0) {
          await db.insert(disbursementLines).values(
            lines.map((line, index) => ({
              batchId: numId,
              receiptId: line.receiptId ? Number(line.receiptId) : null,
              monthKey: line.monthKey || "",
              receiptNo: line.receiptNo || "",
              receiptSerial: index + 1,
              receiptDate: line.receiptDate || "",
              donorId: line.donorId ? Number(line.donorId) : null,
              donorName: line.donorName || "",
              doneeId: line.doneeId ? Number(line.doneeId) : null,
              doneeName: line.doneeName || "",
              doneeCategory: line.doneeCategory || "",
              costCenterId: updated.costCenterId,
              programName: line.programName || "",
              instrumentNo: line.instrumentNo || "",
              instrumentDate: line.instrumentDate || "",
              paidAmount: Number(line.paidAmount || 0).toFixed(2),
              remarks: line.remarks || "",
            }))
          );
        }
      }

      await syncDisbursedAmounts(
        lines ? lines.map((line) => Number(line.receiptId ?? 0)) : []
      );

      await logAudit({
        userId: auth.user.userId,
        userName: auth.user.fullName,
        module: "disbursements",
        action: "edit",
        recordId: String(numId),
        summary: `Updated Disbursement Batch ${existing.batchNo}${
          lines ? ` (${lines.length} line(s))` : ""
        }`,
        changes: diffRows(
          existing as unknown as Record<string, unknown>,
          updated as unknown as Record<string, unknown>
        ),
      });

      return NextResponse.json({ row: updated, unresolved });
    } catch (err) {
      return NextResponse.json(
        { error: toUserMessage(err, "Failed to update the disbursement batch.") },
        { status: 400 }
      );
    }
  }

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
  const affectedReceipts = await batchReceiptIds(numId);
  await db.delete(disbursementBatches).where(eq(disbursementBatches.id, numId));
  if (existing.voucherId) {
    await db.update(vouchers).set({ status: "cancelled" }).where(eq(vouchers.id, existing.voucherId));
  }
  await syncDisbursedAmounts(affectedReceipts);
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
