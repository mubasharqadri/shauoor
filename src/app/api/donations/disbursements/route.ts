import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  disbursementBatches,
  disbursementLines,
  costCenters,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { desc, eq } from "drizzle-orm";

async function nextBatchNo() {
  const year = new Date().getFullYear();
  const prefix = `DISB-${year}-`;
  const all = await db
    .select({ batchNo: disbursementBatches.batchNo })
    .from(disbursementBatches)
    .orderBy(desc(disbursementBatches.id));
  let maxSeq = 0;
  for (const r of all) {
    if (r.batchNo.startsWith(prefix)) {
      const n = parseInt(r.batchNo.slice(prefix.length), 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("disbursements", "view");
  if ("error" in auth) return auth.error;

  const q = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();

  const batches = await db
    .select({
      id: disbursementBatches.id,
      batchNo: disbursementBatches.batchNo,
      title: disbursementBatches.title,
      batchDate: disbursementBatches.batchDate,
      costCenterId: disbursementBatches.costCenterId,
      programName: costCenters.name,
      voucherType: disbursementBatches.voucherType,
      voucherId: disbursementBatches.voucherId,
      voucherNo: disbursementBatches.voucherNo,
      totalAmount: disbursementBatches.totalAmount,
      notes: disbursementBatches.notes,
      status: disbursementBatches.status,
      generatedBy: disbursementBatches.generatedBy,
      generatedAt: disbursementBatches.generatedAt,
      approvedBy: disbursementBatches.approvedBy,
      approvedAt: disbursementBatches.approvedAt,
      proceededBy: disbursementBatches.proceededBy,
      proceededAt: disbursementBatches.proceededAt,
    })
    .from(disbursementBatches)
    .leftJoin(costCenters, eq(disbursementBatches.costCenterId, costCenters.id))
    .orderBy(desc(disbursementBatches.id));

  const lines = await db.select().from(disbursementLines);

  let enriched = batches.map((b) => ({
    ...b,
    lines: lines.filter((l) => l.batchId === b.id),
  }));

  if (q) {
    enriched = enriched.filter(
      (b) =>
        b.batchNo.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        (b.programName || "").toLowerCase().includes(q) ||
        b.status.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ rows: enriched });
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("disbursements", "create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const inputLines = Array.isArray(body.lines) ? body.lines : [];
    if (inputLines.length === 0) {
      return NextResponse.json(
        { error: "Please add at least one disbursement line." },
        { status: 400 }
      );
    }

    const totalAmount = inputLines.reduce(
      (s: number, l: { paidAmount: number }) => s + Number(l.paidAmount || 0),
      0
    );

    const batchNo = body.batchNo || (await nextBatchNo());
    const [created] = await db
      .insert(disbursementBatches)
      .values({
        batchNo,
        title: body.title || `Disbursement ${batchNo}`,
        batchDate: body.batchDate || new Date().toISOString().slice(0, 10),
        costCenterId: body.costCenterId ? Number(body.costCenterId) : null,
        voucherType: body.voucherType === "BPV" ? "BPV" : "CPV",
        totalAmount: totalAmount.toFixed(2),
        notes: body.notes || "",
        status: "draft",
        generatedBy: auth.user.fullName,
        generatedAt: new Date(),
      })
      .returning();

    for (const l of inputLines) {
      await db.insert(disbursementLines).values({
        batchId: created.id,
        receiptId: l.receiptId ? Number(l.receiptId) : null,
        receiptNo: l.receiptNo || "",
        receiptSerial: Number(l.receiptSerial || 1),
        receiptDate: l.receiptDate || "",
        donorId: l.donorId ? Number(l.donorId) : null,
        donorName: l.donorName || "",
        doneeId: l.doneeId ? Number(l.doneeId) : null,
        doneeName: l.doneeName || "",
        doneeCategory: l.doneeCategory || "",
        costCenterId: l.costCenterId ? Number(l.costCenterId) : null,
        programName: l.programName || "",
        instrumentNo: l.instrumentNo || "",
        instrumentDate: l.instrumentDate || "",
        paidAmount: Number(l.paidAmount || 0).toFixed(2),
        remarks: l.remarks || "",
      });
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "disbursements",
      action: "create",
      recordId: String(created.id),
      summary: `Created Disbursement Batch ${batchNo} (${totalAmount})`,
      changes: diffRows(null, created as unknown as Record<string, unknown>),
    });

    return NextResponse.json({ row: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create batch";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
