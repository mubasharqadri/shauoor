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
import {
  createVoucher,
  findAccountByCode,
  splitByMonth,
  type PostingTx,
} from "@/lib/posting";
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
async function generateNextReceiptNo(tx: PostingTx): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RCP-${year}-`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"receipt:" + prefix}))`);

  const [row] = await tx
    .select({
      value: sql<string | null>`max(
        case
          when ${donationReceipts.receiptNo} ~ ${`^${prefix.replace(/-/g, "\\-")}[0-9]+$`}
          then substring(${donationReceipts.receiptNo} from ${prefix.length + 1})::int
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
    console.error("GET receipts error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch donation receipts.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAccess("receipts", "create");
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const donorId = Number(body.donorId);
    if (!donorId) {
      return NextResponse.json({ error: "Please select a donor." }, { status: 400 });
    }
    const [donor] = await db.select().from(donors).where(eq(donors.id, donorId)).limit(1);
    if (!donor) {
      return NextResponse.json({ error: "Selected donor not found." }, { status: 404 });
    }

    const inputLines = Array.isArray(body.lines) ? body.lines : [];
    if (inputLines.length === 0) {
      return NextResponse.json(
        { error: "Please add at least one receipt detail line." },
        { status: 400 }
      );
    }

    const totalAmount = inputLines.reduce(
      (sum: number, line: { amount: number }) => sum + Number(line.amount || 0),
      0
    );
    if (totalAmount <= 0) {
      return NextResponse.json(
        { error: "Total receipt amount must be greater than zero." },
        { status: 400 }
      );
    }

    const vType = body.voucherType === "CRV" ? "CRV" : "BRV";
    const receiptDate = body.receiptDate || new Date().toISOString().slice(0, 10);
    const donationDate = body.donationDate || receiptDate;
    const costCenterId = body.costCenterId ? Number(body.costCenterId) : null;

    // Cash/bank and income accounts are resolved once, before the transaction.
    const cashAcc = await findAccountByCode(vType === "CRV" ? "1000" : "1010");
    const incAcc = await findAccountByCode(donor.donorType === "Zakat" ? "4010" : "4000");

    const { created, postedVoucher, receiptNo } = await db.transaction(async (tx) => {
      const number = body.receiptNo || (await generateNextReceiptNo(tx));

      // Auto post the double-entry voucher (Dr Cash/Bank, Cr Donation Income)
      const voucher =
        cashAcc && incAcc
          ? await createVoucher(
              {
                voucherType: vType,
                voucherDate: receiptDate,
                narration: `Donation receipt ${number} from ${donor.name}`,
                sourceModule: "receipts",
                createdBy: auth.user.fullName,
                lines: [
                  {
                    accountId: cashAcc.id,
                    debit: totalAmount,
                    credit: 0,
                    narration: `Receipt ${number} (${vType})`,
                    costCenterId,
                  },
                  {
                    accountId: incAcc.id,
                    debit: 0,
                    credit: totalAmount,
                    narration: `Donation from ${donor.name}`,
                    partnerType: "donor",
                    partnerId: donor.id,
                    partnerName: donor.name,
                    costCenterId,
                  },
                ],
              },
              tx
            )
          : null;

      const [header] = await tx
        .insert(donationReceipts)
        .values({
          receiptNo: number,
          receiptDate,
          donationDate,
          donorId,
          restrictFund: Boolean(body.restrictFund),
          costCenterId,
          instrumentNo: body.instrumentNo || "",
          instrumentDate: body.instrumentDate || "",
          voucherType: vType,
          voucherId: voucher?.id ?? null,
          voucherNo: voucher?.voucherNo || "",
          totalAmount: totalAmount.toFixed(2),
          remarks: body.remarks || "",
          status: "active",
          createdBy: auth.user.fullName,
        })
        .returning();

      // All detail lines in one statement.
      const insertedLines = await tx
        .insert(donationReceiptLines)
        .values(
          inputLines.map((line: Record<string, unknown>, index: number) => {
            const fromDate = String(line.fromDate || receiptDate);
            const toDate = String(line.toDate || fromDate);
            return {
              receiptId: header.id,
              serialNo: index + 1,
              doneeId: line.doneeId ? Number(line.doneeId) : null,
              category: String(line.category || "General Relief"),
              costCenterId: line.costCenterId ? Number(line.costCenterId) : costCenterId,
              amount: Number(line.amount || 0).toFixed(2),
              fromDate,
              toDate,
              remarks: String(line.remarks || ""),
            };
          })
        )
        .returning({ id: donationReceiptLines.id });

      // Monthly distribution schedule, built in memory and written in one batch.
      const distributionRows: Array<{
        receiptId: number;
        receiptLineId: number;
        donorId: number;
        doneeId: number | null;
        costCenterId: number | null;
        monthKey: string;
        monthLabel: string;
        amount: string;
        disbursedAmount: string;
      }> = [];

      inputLines.forEach((line: Record<string, unknown>, index: number) => {
        const lineId = insertedLines[index]?.id;
        if (!lineId) return;
        const lineAmount = Number(line.amount || 0);
        const fromDate = String(line.fromDate || receiptDate);
        const toDate = String(line.toDate || fromDate);
        const lineCostCenter = line.costCenterId ? Number(line.costCenterId) : costCenterId;
        const doneeId = line.doneeId ? Number(line.doneeId) : null;

        for (const split of splitByMonth(lineAmount, fromDate, toDate)) {
          distributionRows.push({
            receiptId: header.id,
            receiptLineId: lineId,
            donorId,
            doneeId,
            costCenterId: lineCostCenter,
            monthKey: split.monthKey,
            monthLabel: split.monthLabel,
            amount: split.amount.toFixed(2),
            disbursedAmount: "0.00",
          });
        }
      });

      if (distributionRows.length > 0) {
        await tx.insert(donationDistributions).values(distributionRows);
      }

      return { created: header, postedVoucher: voucher, receiptNo: number };
    });

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "receipts",
      action: "create",
      recordId: String(created.id),
      summary: `Created Donation Receipt ${receiptNo} (${totalAmount}) & posted ${
        postedVoucher?.voucherNo || ""
      }`,
      changes: diffRows(null, created as unknown as Record<string, unknown>),
    });

    return NextResponse.json({ row: created }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create receipt";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
