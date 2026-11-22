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
import { createVoucher, findAccountByCode, splitByMonth } from "@/lib/posting";
import { desc, eq } from "drizzle-orm";

async function generateNextReceiptNo(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RCP-${year}-`;
  const all = await db
    .select({ receiptNo: donationReceipts.receiptNo })
    .from(donationReceipts)
    .orderBy(desc(donationReceipts.id));

  let maxSeq = 0;
  for (const r of all) {
    if (r.receiptNo.startsWith(prefix)) {
      const n = parseInt(r.receiptNo.slice(prefix.length), 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireAccess("receipts", "view");
  if ("error" in auth) return auth.error;

  const q = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();

  const rows = await db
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
    .orderBy(desc(donationReceipts.id));

  const lines = await db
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
    .leftJoin(donees, eq(donationReceiptLines.doneeId, donees.id));

  const dists = await db
    .select({
      id: donationDistributions.id,
      receiptId: donationDistributions.receiptId,
      monthKey: donationDistributions.monthKey,
      monthLabel: donationDistributions.monthLabel,
      doneeName: donees.name,
      amount: donationDistributions.amount,
    })
    .from(donationDistributions)
    .leftJoin(donees, eq(donationDistributions.doneeId, donees.id));

  let enriched = rows.map((r) => ({
    ...r,
    lines: lines.filter((l) => l.receiptId === r.id),
    distributions: dists.filter((d) => d.receiptId === r.id),
  }));

  if (q) {
    enriched = enriched.filter(
      (r) =>
        r.receiptNo.toLowerCase().includes(q) ||
        (r.donorName || "").toLowerCase().includes(q) ||
        (r.voucherNo || "").toLowerCase().includes(q) ||
        (r.fundName || "").toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ rows: enriched });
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
      (s: number, l: { amount: number }) => s + Number(l.amount || 0),
      0
    );
    if (totalAmount <= 0) {
      return NextResponse.json(
        { error: "Total receipt amount must be greater than zero." },
        { status: 400 }
      );
    }

    const receiptNo = body.receiptNo || (await generateNextReceiptNo());
    const vType = body.voucherType === "CRV" ? "CRV" : "BRV";
    const receiptDate = body.receiptDate || new Date().toISOString().slice(0, 10);
    const donationDate = body.donationDate || receiptDate;
    const costCenterId = body.costCenterId ? Number(body.costCenterId) : null;

    // Auto post double-entry voucher (Dr Cash/Bank, Cr Donation Income)
    const cashAcc = await findAccountByCode(vType === "CRV" ? "1000" : "1010");
    const incAcc = await findAccountByCode(
      donor.donorType === "Zakat" ? "4010" : "4000"
    );

    let postedVoucher = null;
    if (cashAcc && incAcc) {
      postedVoucher = await createVoucher({
        voucherType: vType,
        voucherDate: receiptDate,
        narration: `Donation receipt ${receiptNo} from ${donor.name}`,
        sourceModule: "receipts",
        createdBy: auth.user.fullName,
        lines: [
          {
            accountId: cashAcc.id,
            debit: totalAmount,
            credit: 0,
            narration: `Receipt ${receiptNo} (${vType})`,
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
      });
    }

    const [created] = await db
      .insert(donationReceipts)
      .values({
        receiptNo,
        receiptDate,
        donationDate,
        donorId,
        restrictFund: Boolean(body.restrictFund),
        costCenterId,
        instrumentNo: body.instrumentNo || "",
        instrumentDate: body.instrumentDate || "",
        voucherType: vType,
        voucherId: postedVoucher?.id ?? null,
        voucherNo: postedVoucher?.voucherNo || "",
        totalAmount: totalAmount.toFixed(2),
        remarks: body.remarks || "",
        status: "active",
        createdBy: auth.user.fullName,
      })
      .returning();

    for (let i = 0; i < inputLines.length; i++) {
      const l = inputLines[i];
      const lineAmt = Number(l.amount || 0);
      const fromDate = l.fromDate || receiptDate;
      const toDate = l.toDate || fromDate;
      const lineCC = l.costCenterId ? Number(l.costCenterId) : costCenterId;
      const doneeId = l.doneeId ? Number(l.doneeId) : null;

      const [createdLine] = await db
        .insert(donationReceiptLines)
        .values({
          receiptId: created.id,
          serialNo: i + 1,
          doneeId,
          category: l.category || "General Relief",
          costCenterId: lineCC,
          amount: lineAmt.toFixed(2),
          fromDate,
          toDate,
          remarks: l.remarks || "",
        })
        .returning();

      const splits = splitByMonth(lineAmt, fromDate, toDate);
      for (const s of splits) {
        await db.insert(donationDistributions).values({
          receiptId: created.id,
          receiptLineId: createdLine.id,
          donorId,
          doneeId,
          costCenterId: lineCC,
          monthKey: s.monthKey,
          monthLabel: s.monthLabel,
          amount: s.amount.toFixed(2),
          disbursedAmount: "0.00",
        });
      }
    }

    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "receipts",
      action: "create",
      recordId: String(created.id),
      summary: `Created Donation Receipt ${receiptNo} (${totalAmount}) & posted ${postedVoucher?.voucherNo || ""}`,
      changes: diffRows(null, created as unknown as Record<string, unknown>),
    });

    return NextResponse.json({ row: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create receipt";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
