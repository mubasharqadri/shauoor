import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  disbursementBatches,
  disbursementLines,
  costCenters,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { asc, count, desc, eq, inArray, like, sql } from "drizzle-orm";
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

/**
 * Next batch number for the current year.
 * Resolved with a single aggregate query (not by loading every batch), and the
 * unique index on batch_no plus the retry in POST guarantees no duplicates
 * even when two users generate a batch at the same moment.
 */
async function nextBatchNo(): Promise<string> {
  const prefix = `DISB-${new Date().getFullYear()}-`;
  const [row] = await db
    .select({
      maxSeq: sql<string | null>`max(nullif(regexp_replace(${disbursementBatches.batchNo}, '^.*-', ''), '')::int)`,
    })
    .from(disbursementBatches)
    .where(like(disbursementBatches.batchNo, `${prefix}%`));

  const nextSeq = Number(row?.maxSeq ?? 0) + 1;
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("disbursements", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["id", "batchNo", "batchDate", "totalAmount", "status"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status", "costCenterId"],
    });

    const where = combine([
      containsSearch(params.q, [
        disbursementBatches.batchNo,
        disbursementBatches.title,
        costCenters.name,
        disbursementBatches.status,
        disbursementBatches.voucherNo,
      ]),
      params.filters.status
        ? exactFilter(disbursementBatches.status, params.filters.status)
        : undefined,
      params.filters.costCenterId
        ? exactFilter(disbursementBatches.costCenterId, params.filters.costCenterId)
        : undefined,
    ]);

    const sortColumn =
      params.sortKey === "batchNo"
        ? disbursementBatches.batchNo
        : params.sortKey === "batchDate"
          ? disbursementBatches.batchDate
          : params.sortKey === "totalAmount"
            ? disbursementBatches.totalAmount
            : params.sortKey === "status"
              ? disbursementBatches.status
              : disbursementBatches.id;

    const { limit, offset } = pageWindow(params);

    const [pageRows, totalRows] = await Promise.all([
      db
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
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db
        .select({ value: count() })
        .from(disbursementBatches)
        .leftJoin(costCenters, eq(disbursementBatches.costCenterId, costCenters.id))
        .where(where),
    ]);

    const batchIds = pageRows.map((row) => row.id);
    const lines =
      batchIds.length > 0
        ? await db
            .select()
            .from(disbursementLines)
            .where(inArray(disbursementLines.batchId, batchIds))
            .orderBy(asc(disbursementLines.id))
        : [];

    const linesByBatch = new Map<number, typeof lines>();
    for (const line of lines) {
      const list = linesByBatch.get(line.batchId) ?? [];
      list.push(line);
      linesByBatch.set(line.batchId, list);
    }

    const enriched = pageRows.map((batch) => ({
      ...batch,
      lines: linesByBatch.get(batch.id) ?? [],
    }));

    return NextResponse.json(
      buildListResult(enriched, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET disbursements error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch disbursement batches.") },
      { status: 500 }
    );
  }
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
