import { normalizeImportRef,importFingerprint,priorImport,saveImport } from "@/lib/import-reference";
import { financialRoute } from "@/lib/financial-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  donationReceipts,
  donationReceiptLines,
  donationDistributions,
  donors,
  donees,
  costCenters,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { logAudit, diffRows } from "@/lib/audit";
import { moneyCents, validDate, today } from "@/lib/financial-validation";
import type { PostingTx } from "@/lib/posting";
import {
  buildReceiptDistributions,
  normalizePurpose,
  normalizeReceiptLines,
  postReceiptVoucher,
  resolveDonorsByReference,
  resolveNgoShare,
} from "@/lib/receipts";
import { asc, count, eq, inArray, like, sql } from "drizzle-orm";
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
 * Next receipt number, e.g. `RCP-2026-0042`.
 *
 * Must run inside a transaction: a per-prefix advisory lock serialises
 * concurrent receipts, and the sequence is read with a single aggregate instead
 * of loading every receipt ever created.
 */
async function generateNextReceiptNo(tx: PostingTx, date=today()): Promise<string> {
  const year = validDate(date).slice(0,4);
  const prefix = `RCP-${year}-`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"receipt:" + prefix}))`);

  const [row] = await tx
    .select({
      value: sql<string | null>`max(
        case
          when ${donationReceipts.receiptNo} ~ ${`^${prefix.replace(/-/g, "\\-")}[0-9]{1,9}$`}
          then substring(${donationReceipts.receiptNo} from ${prefix.length + 1}::int)::int
        end
      )`,
    })
    .from(donationReceipts)
    .where(like(donationReceipts.receiptNo, `${prefix}%`));

  const nextSeq = (Number(row?.value ?? 0) || 0) + 1;
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("receipts", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 25,
      allowedSorts: ["id", "receiptNo", "receiptDate", "donationDate", "totalAmount", "status"],
      defaultSort: "id",
      defaultDir: "desc",
      allowedFilters: ["status", "voucherType", "costCenterId"],
    });

    const where = combine([
      containsSearch(params.q, [
        donationReceipts.receiptNo,
        donors.name,
        donors.mobile,
        donationReceipts.voucherNo,
        costCenters.name,
        donationReceipts.instrumentNo,
      ]),
      params.filters.status
        ? exactFilter(donationReceipts.status, params.filters.status)
        : undefined,
      params.filters.voucherType
        ? exactFilter(donationReceipts.voucherType, params.filters.voucherType)
        : undefined,
      params.filters.costCenterId
        ? exactFilter(donationReceipts.costCenterId, params.filters.costCenterId)
        : undefined,
    ]);

    const sortColumn =
      params.sortKey === "receiptNo"
        ? donationReceipts.receiptNo
        : params.sortKey === "receiptDate"
          ? donationReceipts.receiptDate
          : params.sortKey === "donationDate"
            ? donationReceipts.donationDate
            : params.sortKey === "totalAmount"
              ? donationReceipts.totalAmount
              : params.sortKey === "status"
                ? donationReceipts.status
                : donationReceipts.id;

    const { limit, offset } = pageWindow(params);

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          id: donationReceipts.id,
          receiptNo: donationReceipts.receiptNo,
          receiptDate: donationReceipts.receiptDate,
          donationDate: donationReceipts.donationDate,
          donorId: donationReceipts.donorId,
          donorName: donors.name,
          donorEmail: donors.email,
          donorPhone: donors.mobile,
          restrictFund: donationReceipts.restrictFund,
          costCenterId: donationReceipts.costCenterId,
          fundName: costCenters.name,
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
          createdBy: donationReceipts.createdBy,
        })
        .from(donationReceipts)
        .leftJoin(donors, eq(donationReceipts.donorId, donors.id))
        .leftJoin(costCenters, eq(donationReceipts.costCenterId, costCenters.id))
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db
        .select({ value: count() })
        .from(donationReceipts)
        .leftJoin(donors, eq(donationReceipts.donorId, donors.id))
        .leftJoin(costCenters, eq(donationReceipts.costCenterId, costCenters.id))
        .where(where),
    ]);

    // Child rows are fetched only for the receipts on this page.
    const receiptIds = rows.map((row) => row.id);
    const [lines, distributions] =
      receiptIds.length > 0
        ? await Promise.all([
            db
              .select({
                id: donationReceiptLines.id,
                receiptId: donationReceiptLines.receiptId,
                serialNo: donationReceiptLines.serialNo,
                doneeId: donationReceiptLines.doneeId,
                doneeName: donees.name,
                guardianName: donees.guardianName,
                category: donationReceiptLines.category,
                costCenterId: donationReceiptLines.costCenterId,
                amount: donationReceiptLines.amount,
                fromDate: donationReceiptLines.fromDate,
                toDate: donationReceiptLines.toDate,
                remarks: donationReceiptLines.remarks,
              })
              .from(donationReceiptLines)
              .leftJoin(donees, eq(donationReceiptLines.doneeId, donees.id))
              .where(inArray(donationReceiptLines.receiptId, receiptIds))
              .orderBy(asc(donationReceiptLines.serialNo), asc(donationReceiptLines.id)),
            db
              .select({
                id: donationDistributions.id,
                receiptId: donationDistributions.receiptId,
                monthKey: donationDistributions.monthKey,
                monthLabel: donationDistributions.monthLabel,
                doneeName: donees.name,
                amount: donationDistributions.amount,
                disbursedAmount: donationDistributions.disbursedAmount,
                receiptLineId: donationDistributions.receiptLineId,
              })
              .from(donationDistributions)
              .leftJoin(donees, eq(donationDistributions.doneeId, donees.id))
              .where(inArray(donationDistributions.receiptId, receiptIds))
              .orderBy(asc(donationDistributions.monthKey), asc(donationDistributions.id)),
          ])
        : [[], []];

    const linesByReceipt = new Map<number, typeof lines>();
    for (const line of lines) {
      const list = linesByReceipt.get(line.receiptId) ?? [];
      list.push(line);
      linesByReceipt.set(line.receiptId, list);
    }
    const distsByReceipt = new Map<number, typeof distributions>();
    for (const dist of distributions) {
      const list = distsByReceipt.get(dist.receiptId) ?? [];
      list.push(dist);
      distsByReceipt.set(dist.receiptId, list);
    }

    const enriched = rows.map((row) => ({
      ...row,
      lines: linesByReceipt.get(row.id) ?? [],
      distributions: distsByReceipt.get(row.id) ?? [],
    }));

    return NextResponse.json(
      buildListResult(enriched, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET receipts error:");
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch donation receipts.") },
      { status: 500 }
    );
  }
}

/**
 * Creates one receipt (header + lines + monthly distribution) and then posts its
 * CRV/BRV voucher. The voucher step is deliberately outside the receipt
 * transaction: a posting problem must never throw away a donation that was
 * already received — the response carries a readable `warning` instead.
 */
async function createReceipt(input: {
  donor: { id: number; name: string; donorType: string };
  receiptNo?: string;
  receiptDate: string;
  donationDate: string;
  voucherType: string;
  costCenterId: number | null;
  instrumentNo: string;
  instrumentDate: string;
  remarks: string;
  restrictFund: boolean;
  purpose?: unknown;
  /** Header amount, used when the receipt is core (NGO operations) funding. */
  amount?: unknown;
  adminSharePercent?: unknown;
  lines: Record<string, unknown>[];
  createdBy: string;
}) {
  validDate(input.receiptDate,"Receipt date");validDate(input.donationDate,"Donation date");
  const headerNo = input.receiptNo || "";
  const vType = input.voucherType === "CRV" ? "CRV" : "BRV";
  const purpose = normalizePurpose(input.purpose);

  const normalized = normalizeReceiptLines(
    purpose==="NGO Operations"?[]:input.lines,
    input.receiptDate,
    input.costCenterId
  );

  // `totalAmount` is always the gross money the donor handed over. For a
  // programme donation it is the sum of the beneficiary lines; a core-funding
  // receipt has no beneficiary line, so its amount comes straight from the form.
  const lineTotal = Number(
    normalized.reduce((sum, line) => sum + line.amount, 0).toFixed(2)
  );
  const gross =
    purpose === "NGO Operations"
      ? Number((Number(input.amount) > 0 ? Number(input.amount) : lineTotal).toFixed(2))
      : lineTotal;
  moneyCents(gross,"Receipt total",true);
  if(purpose==="Program"&&!normalized.length)throw new Error("Program receipts require beneficiary lines.");
  const share = resolveNgoShare({
    totalAmount: gross,
    adminSharePercent: input.adminSharePercent,
    purpose,
  });

  if(share.purpose==="Program"&&share.percent>=100)throw new Error("Programme share cannot be 100%.");
  const { created, totalAmount } = await db.transaction(async (tx) => {
    const number = headerNo || (await generateNextReceiptNo(tx as PostingTx,input.receiptDate));

    const [header] = await tx
      .insert(donationReceipts)
      .values({
        receiptNo: number,
        receiptDate: input.receiptDate,
        donationDate: input.donationDate,
        donorId: input.donor.id,
        restrictFund: input.restrictFund,
        costCenterId: input.costCenterId,
        instrumentNo: input.instrumentNo,
        instrumentDate: input.instrumentDate,
        voucherType: vType,
        voucherId: null,
        voucherNo: "",
        totalAmount: gross.toFixed(2),
        purpose: share.purpose,
        adminSharePercent: share.percent.toFixed(2),
        adminShareAmount: share.adminShare.toFixed(2),
        programAmount: share.program.toFixed(2),
        remarks: input.remarks,
        status: "active",
        createdBy: input.createdBy,
      })
      .returning();

    const insertedLines =
      normalized.length === 0
        ? []
        : await tx
            .insert(donationReceiptLines)
            .values(
              normalized.map((line) => ({
                receiptId: header.id,
                serialNo: line.serialNo,
                doneeId: line.doneeId,
                category: line.category,
                costCenterId: line.costCenterId,
                amount: line.amount.toFixed(2),
                fromDate: line.fromDate,
                toDate: line.toDate,
                remarks: line.remarks,
              }))
            )
            .returning({ id: donationReceiptLines.id });

    const distributions = buildReceiptDistributions({
      receiptId: header.id,
      donorId: input.donor.id,
      costCenterId: input.costCenterId,
      lines: normalized,
      lineIds: insertedLines.map((row) => row.id),
      adminSharePercent: share.percent,
      programAmount: share.program,
    });

    if (distributions.length > 0) {
      await tx.insert(donationDistributions).values(distributions);
    }

    return { created: header, totalAmount: gross };
  });

  const { voucher, warning } = await postReceiptVoucher({
    receiptId: created.id,
    receiptNo: created.receiptNo,
    receiptDate: created.receiptDate,
    donationDate: created.donationDate,
    voucherType: vType,
    donorId: input.donor.id,
    donorName: input.donor.name,
    donorType: input.donor.donorType,
    totalAmount,
    costCenterId: input.costCenterId,
    createdBy: input.createdBy,
    purpose: created.purpose,
    adminShareAmount: Number(created.adminShareAmount),
    programAmount: Number(created.programAmount),
  });

  if (!voucher)throw new Error("Receipt not saved: "+warning.replace(/^Receipt saved, but the /i,""));
  if (voucher) {
    await db
      .update(donationReceipts)
      .set({ voucherId: voucher.id, voucherNo: voucher.voucherNo })
      .where(eq(donationReceipts.id, created.id));
    created.voucherId = voucher.id;
    created.voucherNo = voucher.voucherNo;
  }

  return { row: created, totalAmount, warning, voucherNo: voucher?.voucherNo || "" };
}

async function POSTHandler(req: NextRequest) {
  const auth = await requireAccess("receipts", "create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();

    /* ------------------------------------------------------------------ *
     * CSV import: one row per receipt detail line. Rows that share a
     * receipt number (or, when blank, a donor + receipt date) are merged into
     * a single receipt. Donors can be referenced by membership no, CNIC or id.
     * ------------------------------------------------------------------ */
    if (Array.isArray(body.importRows)) {
      const importAuth = await requireAccess("receipts", "import");
      if ("error" in importAuth) return importAuth.error;

      const rows = body.importRows as Record<string, unknown>[];
      if (rows.length === 0) {
        return NextResponse.json({ error: "No rows found in the uploaded file." }, { status: 400 });
      }

      const resolveDonor = await resolveDonorsByReference(
        rows.map((row) => ({
          donorId: row.donorId,
          membershipNo: row.membershipNo ?? row.membership,
          cnic: row.cnic,
        }))
      );

      if(rows.length>2000)throw new Error("Maximum 2,000 receipt detail rows per upload.");
      const groups = new Map<string, { donor: ReturnType<typeof resolveDonor>; rows: Record<string, unknown>[] }>();
      const unresolved: string[] = [];

      for (const row of rows) {
        const donor = resolveDonor({
          donorId: row.donorId,
          membershipNo: row.membershipNo ?? row.membership,
          cnic: row.cnic,
        });
        if (!donor) {
          const ref = String(row.membershipNo ?? row.donorId ?? row.cnic ?? "?");
          if (!unresolved.includes(ref)) unresolved.push(ref);
          continue;
        }
        const key = normalizeImportRef(row.externalRef || row.receiptNo);
        const group = groups.get(key) ?? { donor, rows: [] };
        if(group.donor?.id!==donor.id)throw new Error("One receipt reference cannot belong to different donors.");
        group.rows.push(row);
        groups.set(key, group);
      }

      if(unresolved.length)throw new Error("Unmatched donor references: "+unresolved.slice(0,5).join(", ")+". No receipt was imported.");
      if (groups.size === 0) {
        return NextResponse.json(
          {
            error: `None of the donors in the file could be matched. Check the membership numbers${
              unresolved.length ? `: ${unresolved.slice(0, 5).join(", ")}` : "."
            }`,
          },
          { status: 400 }
        );
      }

      const createdIds: number[] = [];
      const warnings: string[] = [];
      const voucherNos: string[] = [];
      const duplicates:string[]=[];

      for (const [key, group] of groups.entries()) {
        const first = group.rows[0];
        for(const f of ["receiptNo","receiptDate","donationDate","voucherType","purpose","adminSharePercent","instrumentNo","instrumentDate","restrictFund"]) {
          if(group.rows.some(row=>String(row[f]??"")!==String(first[f]??"")))throw new Error("Conflicting "+f+" in receipt "+key);
        }
        const fingerprint=importFingerprint(group.rows);
        const previous=await priorImport("receipt",key,fingerprint);
        if(previous){duplicates.push(previous.localNo);continue;}
        const sourceNo=String(first.receiptNo||"").trim();
        if(sourceNo){
          const [existing]=await db.select({id:donationReceipts.id}).from(donationReceipts).where(eq(donationReceipts.receiptNo,sourceNo)).limit(1);
          if(existing)throw new Error("Receipt "+sourceNo+" already exists. Check the existing receipt before importing.");
        }
        const receiptDate = String(first.receiptDate || "").slice(0, 10) || today();
        const result = await createReceipt({
          donor: group.donor!,
          receiptNo: String(first.receiptNo || "").trim() || undefined,
          receiptDate,
          donationDate: String(first.donationDate || "").slice(0, 10) || receiptDate,
          voucherType: String(first.voucherType || "BRV"),
          costCenterId: first.costCenterId ? Number(first.costCenterId) : null,
          instrumentNo: String(first.instrumentNo || ""),
          instrumentDate: String(first.instrumentDate || ""),
          remarks: String(first.remarks || `Imported receipt ${key}`),
          restrictFund: first.restrictFund === undefined ? true : Boolean(first.restrictFund),
          purpose: first.purpose,
          amount: first.amount,
          adminSharePercent: first.adminSharePercent,
          lines: group.rows.map((row) => ({
            doneeId: row.doneeId,
            category: row.category,
            costCenterId: row.costCenterId,
            amount: row.amount,
            fromDate: row.fromDate,
            toDate: row.toDate,
            remarks: row.remarks,
          })),
          createdBy: importAuth.user.fullName,
        });
        await saveImport("receipt",key,fingerprint,result.row.id,result.row.receiptNo);
        createdIds.push(result.row.id);
        if (result.voucherNo) voucherNos.push(result.voucherNo);
        if (result.warning) warnings.push(`${result.row.receiptNo}: ${result.warning}`);
      }

      await logAudit({
        userId: importAuth.user.userId,
        userName: importAuth.user.fullName,
        module: "receipts",
        action: "import",
        recordId: `bulk:${createdIds.length}`,
        summary: `Imported ${createdIds.length} donation receipt(s) from CSV & posted ${voucherNos.length} voucher(s)`,
      });

      return NextResponse.json(
        {
          rows: createdIds.map((id) => ({ id })),
          count: createdIds.length,
          duplicates,
          // Every imported receipt posts its own CRV/BRV voucher, like the form.
          voucherNos,
          voucherCount: voucherNos.length,
          unresolved,
          warning: warnings.join(" "),
        },
        { status: 201 }
      );
    }

    /* --------------------------- single receipt ------------------------- */
    const donorId = Number(body.donorId);
    if (!donorId) {
      return NextResponse.json({ error: "Please select a donor." }, { status: 400 });
    }
    const [donor] = await db.select().from(donors).where(eq(donors.id, donorId)).limit(1);
    if (!donor) {
      return NextResponse.json({ error: "Selected donor not found." }, { status: 404 });
    }

    const purpose = normalizePurpose(body.purpose);
    const inputLines = Array.isArray(body.lines) ? body.lines : [];

    // A core-funding (NGO operations) receipt has no beneficiary line: the money
    // is not released to anyone, it pays the society's own running costs.
    if (inputLines.length === 0 && purpose !== "NGO Operations") {
      return NextResponse.json(
        { error: "Please add at least one receipt detail line." },
        { status: 400 }
      );
    }

    const totalAmount =
      purpose === "NGO Operations"
        ? Number(body.amount || 0) ||
          inputLines.reduce((sum: number, line: { amount: number }) => sum + Number(line.amount || 0), 0)
        : inputLines.reduce(
            (sum: number, line: { amount: number }) => sum + Number(line.amount || 0),
            0
          );
    if (totalAmount <= 0) {
      return NextResponse.json(
        { error: "Total receipt amount must be greater than zero." },
        { status: 400 }
      );
    }

    const share = resolveNgoShare({
      totalAmount,
      adminSharePercent: body.adminSharePercent,
      purpose,
    });
    if (share.percent >= 100 && share.purpose === "Program") {
      return NextResponse.json(
        {
          error:
            "The NGO share cannot be 100% on a programme donation. Use purpose “NGO Operations” for core funding instead.",
        },
        { status: 400 }
      );
    }

    const receiptDate = body.receiptDate || today();
    const result = await createReceipt({
      donor: { id: donor.id, name: donor.name, donorType: donor.donorType },
      receiptNo: body.receiptNo ? String(body.receiptNo) : undefined,
      receiptDate,
      donationDate: body.donationDate || receiptDate,
      voucherType: String(body.voucherType || "BRV"),
      costCenterId: body.costCenterId ? Number(body.costCenterId) : null,
      instrumentNo: String(body.instrumentNo || ""),
      instrumentDate: String(body.instrumentDate || ""),
      remarks: String(body.remarks || ""),
      restrictFund: Boolean(body.restrictFund),
      purpose,
      amount: body.amount,
      adminSharePercent: body.adminSharePercent,
      lines: inputLines,
      createdBy: auth.user.fullName,
    });

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "receipts",
      action: "create",
      recordId: String(result.row.id),
      summary: `Created Donation Receipt ${result.row.receiptNo} (${totalAmount}) & posted ${
        result.voucherNo || "no voucher"
      }`,
      changes: diffRows(null, result.row as unknown as Record<string, unknown>),
    });

    return NextResponse.json(
      { row: result.row, warning: result.warning },
      { status: 201 }
    );
  } catch (err) {
    const message =
      toUserMessage(err,"Failed to create receipt");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export const POST=financialRoute(POSTHandler);
