import { normalizeImportRef,importFingerprint,priorImport,saveImport } from "@/lib/import-reference";
import { moneyCents,validDate,today } from "@/lib/financial-validation";
import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  disbursementBatches,
  disbursementLines,
  costCenters,
  donors,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { hasPermission } from "@/lib/permissions";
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
import {
  payDisbursementBatch,
  pickMonth,
  receiptSchedules,
  resolveDisbursementLines,
  type DisbursementLineInput,
  type ReceiptMonth,
} from "@/lib/disbursements";

/**
 * Next batch number for the current year.
 * Resolved with a single aggregate query (not by loading every batch), and the
 * unique index on batch_no plus the retry in POST guarantees no duplicates
 * even when two users generate a batch at the same moment.
 */
async function nextBatchNo(date=today()): Promise<string> {
  const prefix = `DISB-${validDate(date).slice(0,4)}-`;
  const [row] = await db
    .select({
      maxSeq: sql<string | null>`max(case when ${disbursementBatches.batchNo} ~ ${'^'+prefix+'[0-9]{1,9}$'} then substring(${disbursementBatches.batchNo} from ${prefix.length+1}::int)::int end)`,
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
            .select({
              line: disbursementLines,
              donorPhone: donors.mobile,
              donorEmail: donors.email,
              donorMembershipNo: donors.membershipNo,
            })
            .from(disbursementLines)
            .leftJoin(donors, eq(disbursementLines.donorId, donors.id))
            .where(inArray(disbursementLines.batchId, batchIds))
            .orderBy(asc(disbursementLines.id))
        : [];

    const flattened = lines.map((row) => ({
      ...row.line,
      donorPhone: row.donorPhone ?? "",
      donorEmail: row.donorEmail ?? "",
      donorMembershipNo: row.donorMembershipNo ?? "",
    }));

    const linesByBatch = new Map<number, typeof flattened>();
    for (const line of flattened) {
      const list = linesByBatch.get(line.batchId) ?? [];
      list.push(line);
      linesByBatch.set(line.batchId, list);
    }

    const enriched = pageRows.map((batch) => ({
      ...batch,
      lines: linesByBatch.get(batch.id) ?? [],
    }));

    // Month-wise schedule of every receipt on this page: the editor needs it to
    // offer the months a payment can settle and to show what is still open.
    const scheduleMap = await receiptSchedules(
      enriched.flatMap((batch) => batch.lines.map((line) => Number(line.receiptId ?? 0)))
    );
    const months: Record<string, ReceiptMonth[]> = {};
    for (const [receiptId, list] of scheduleMap.entries()) {
      months[String(receiptId)] = list;
    }

    const result = buildListResult(enriched, Number(totalRows[0]?.value ?? 0), params);
    return NextResponse.json({ ...result, months });
  } catch (err) {
    console.error("GET disbursements error:");
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch disbursement batches.") },
      { status: 500 }
    );
  }
}

/**
 * Creates a disbursement batch (header + lines) from already-resolved lines.
 * Shares the insert logic between the manual editor and the CSV importer.
 */
async function insertBatch(input: {
  title: string;
  batchNo?:string;
  batchDate: string;
  voucherType: string;
  costCenterId: number | null;
  notes: string;
  lines: Array<{
    receiptId?: number | null;
    receiptNo?: string;
    receiptDate?: string;
    donorId?: number | null;
    donorName?: string;
    doneeId?: number | null;
    doneeName?: string;
    doneeCategory?: string;
    paidAmount?: number | string;
    programName?: string;
    remarks?: string;
    instrumentNo?: string;
    instrumentDate?: string;
    monthKey?: string;
  }>;
  createdBy: string;
}) {
  const scheduleMap = await receiptSchedules(
    input.lines.map((line) => Number(line.receiptId ?? 0))
  );
  const lines = input.lines.map((line) => {
    const month = line.receiptId
      ? pickMonth(scheduleMap.get(Number(line.receiptId)), line.monthKey)
      : null;
    return {
      ...line,
      monthKey: month?.monthKey ?? "",
      paidAmount: moneyCents(line.paidAmount??month?.remaining??0,"Payment amount",true)/100,
    };
  });

  const totalAmount = lines.reduce((sum, line) => sum + Number(line.paidAmount || 0), 0);
  if(!lines.length||lines.length>2000)throw new Error("A batch needs 1–2,000 payment lines.");
  validDate(input.batchDate,"Batch date");
  const batchNo = input.batchNo||await nextBatchNo(input.batchDate);

  const [created] = await db
    .insert(disbursementBatches)
    .values({
      batchNo,
      title: input.title,
      batchDate: input.batchDate,
      costCenterId: input.costCenterId,
      voucherType: input.voucherType,
      totalAmount: totalAmount.toFixed(2),
      notes: input.notes,
      status: "draft",
      generatedBy: input.createdBy,
      generatedAt: new Date(),
    })
    .returning();

  if (lines.length > 0) {
    await db.insert(disbursementLines).values(
      lines.map((line, index) => ({
        batchId: created.id,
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
        costCenterId: input.costCenterId,
        programName: line.programName || "",
        instrumentNo: line.instrumentNo || "",
        instrumentDate: line.instrumentDate || "",
        paidAmount: Number(line.paidAmount || 0).toFixed(2),
        remarks: line.remarks || "",
      }))
    );
  }

  return { created, totalAmount };
}

async function POSTHandler(req: NextRequest) {
  const auth = await requireAccess("disbursements", "create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();

    /* ------------------------------------------------------------------ *
     * Bank-portal import: the file usually holds nothing but the beneficiary
     * membership numbers. Each row is resolved to its donor **and** to that
     * donor's donation receipt, so the batch is fully referenced on creation.
     * ------------------------------------------------------------------ */
    if (Array.isArray(body.importRows)) {
      const importAuth = await requireAccess("disbursements", "import");
      if ("error" in importAuth) return importAuth.error;

      const rawRows = body.importRows as (DisbursementLineInput & {externalRef?:unknown})[];
      if(rawRows.length>2000)throw new Error("Maximum 2,000 disbursement rows per upload.");
      if (rawRows.length === 0) {
        return NextResponse.json(
          { error: "No rows found in the uploaded file." },
          { status: 400 }
        );
      }

      const ref=String(body.externalRef||rawRows[0]?.externalRef||"").trim();
      const externalRef=ref?normalizeImportRef(ref):"";
      if(externalRef&&rawRows.some(r=>r.externalRef&&normalizeImportRef(r.externalRef)!==externalRef))throw new Error("Use the same batch externalRef on every row.");
      const fingerprint=importFingerprint({rows:rawRows,batchDate:body.batchDate??"",voucherType:body.voucherType??"",costCenterId:body.costCenterId??""});
      if(externalRef){const previous=await priorImport("disbursement",externalRef,fingerprint);if(previous)return NextResponse.json({count:0,duplicate:true,voucherNo:previous.localNo,warning:"Batch already imported."});}
      const resolved = await resolveDisbursementLines(rawRows);
      if(resolved.unresolved.length)throw new Error("Unresolved bank-list references: "+resolved.unresolved.slice(0,5).map(r=>r.reason).join("; "));
      if (resolved.lines.length === 0) {
        return NextResponse.json(
          {
            error: `None of the uploaded membership numbers matched a donor. ${
              resolved.unresolved[0]?.reason ?? ""
            }`.trim(),
          },
          { status: 400 }
        );
      }

      const batchDate =
        String(body.batchDate || "").slice(0, 10) || today();
      const { created, totalAmount } = await insertBatch({
        title: String(body.title || `Bank portal payment ${batchDate}`),
        batchDate,
        voucherType: String(body.voucherType) === "BPV" ? "BPV" : "CPV",
        costCenterId: body.costCenterId ? Number(body.costCenterId) : null,
        notes: String(body.notes || "Imported from bank portal membership list"),
        lines: resolved.lines,
        createdBy: importAuth.user.fullName,
      });

      /* ---------------------------------------------------------------- *
       * A bank-portal file is a record of money that has already left the
       * account, so the batch is completed on import: the payment voucher
       * (CPV/BPV) is posted and the batch is marked paid, which also updates
       * each receipt's month-wise release figures. Pass `postVoucher: false`
       * to stop at a draft batch for review.
       * ---------------------------------------------------------------- */
      // Completing the batch posts a payment voucher, so it needs the same right
      // as the “Mark paid” action — an import-only role still gets a draft batch.
      const mayPay = hasPermission(importAuth.user.permissions, "disbursements", "edit");
      const completeOnImport = body.postVoucher !== false && mayPay && !!externalRef;
      let row = created;
      let warning = body.postVoucher !== false && !externalRef ? "Draft only: provide a unique bank batch externalRef for automatic posting." : body.postVoucher !== false && !mayPay
        ? "Imported as a draft batch: your role cannot post payment vouchers (needs disbursements.edit)."
        : "";
      let voucherNo = "";

      if (completeOnImport && totalAmount <= 0) {
        warning =
          "Imported as a draft batch: the matched receipts have nothing left to pay for the selected month.";
      }

      if (completeOnImport && totalAmount > 0) {
        const paid = await payDisbursementBatch(created, {
          paidBy: importAuth.user.fullName,
        });
        row = paid.row;
        voucherNo = paid.row.voucherNo || "";

        if (paid.warning) {
          // No voucher means the batch must not claim to be paid: keep it as a
          // draft so it can be paid from the list once the cause is fixed.
          const [draft] = await db
            .update(disbursementBatches)
            .set({ status: "draft", voucherId: null, voucherNo: "", proceededBy: "", proceededAt: null })
            .where(eq(disbursementBatches.id, created.id))
            .returning();
          row = draft ?? row;
          warning = `Imported as a draft batch — ${paid.warning}`;
        }
      }

      if(externalRef)await saveImport("disbursement",externalRef,fingerprint,created.id,row.voucherNo||row.batchNo);
      await logAudit({
        userId: importAuth.user.userId,
        userName: importAuth.user.fullName,
        module: "disbursements",
        action: "import",
        recordId: String(created.id),
        summary: completeOnImport
          ? `Imported ${resolved.lines.length} bank-portal member payment(s) into ${created.batchNo}, marked paid & posted ${voucherNo || "no voucher"}`
          : `Imported ${resolved.lines.length} bank-portal member payment(s) into ${created.batchNo} (draft)`,
      });

      return NextResponse.json(
        {
          row,
          count: resolved.lines.length,
          totalAmount,
          voucherNo,
          warning,
          unresolved: resolved.unresolved,
        },
        { status: 201 }
      );
    }
    let inputLines = Array.isArray(body.lines) ? body.lines : [];
    if (inputLines.length === 0) {
      return NextResponse.json(
        { error: "Please add at least one disbursement line." },
        { status: 400 }
      );
    }

    // Lines may be entered by membership number only — resolve them to the
    // donor and that donor's receipt before they are stored.
    if (
      inputLines.some(
        (line: DisbursementLineInput) =>
          !line.donorId && (line.membershipNo || line.cnic)
      )
    ) {
      const resolved = await resolveDisbursementLines(inputLines);
      if (resolved.lines.length === 0) {
        return NextResponse.json(
          {
            error: `No membership number matched a donor. ${
              resolved.unresolved[0]?.reason ?? ""
            }`.trim(),
          },
          { status: 400 }
        );
      }
      inputLines = resolved.lines;
    }

    const batchDate=validDate(body.batchDate||today(),"Batch date");
    const {created,totalAmount}=await insertBatch({
      title:String(body.title||"Disbursement "+batchDate),batchNo:body.batchNo?String(body.batchNo):undefined,
      batchDate,voucherType:body.voucherType==="BPV"?"BPV":"CPV",costCenterId:body.costCenterId?Number(body.costCenterId):null,
      notes:String(body.notes||""),lines:inputLines,createdBy:auth.user.fullName
    });
    const batchNo=created.batchNo;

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
    return NextResponse.json({ error: toUserMessage(err,"Failed to create batch") }, { status: 400 });
  }
}

export const POST=financialRoute(POSTHandler);
