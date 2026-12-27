import { db } from "@/db";
import {
  donationDistributions,
  donationReceiptLines,
  donors,
  type donationReceipts,
} from "@/db/schema";
import { eq, inArray, or } from "drizzle-orm";
import {
  createVoucher,
  findAccountByCode,
  splitByMonth,
  type PostingTx,
} from "@/lib/posting";

/**
 * Shared helpers for donation receipts.
 *
 * Receipts are the one document that must never be blocked by accounting
 * plumbing: the receipt is written first and the double-entry voucher is posted
 * afterwards. If the voucher cannot be posted (missing chart-of-accounts entry,
 * locked period, …) the receipt is still saved and a readable `warning` is
 * returned, so the operator can fix the cause and re-post — instead of losing
 * the donation.
 */

export interface ReceiptLineInput {
  doneeId?: unknown;
  category?: unknown;
  costCenterId?: unknown;
  amount?: unknown;
  fromDate?: unknown;
  toDate?: unknown;
  remarks?: unknown;
}

export interface ReceiptVoucherInput {
  receiptNo: string;
  receiptDate: string;
  donationDate: string;
  voucherType: string;
  donorId: number;
  donorName: string;
  donorType: string;
  totalAmount: number;
  costCenterId: number | null;
  createdBy: string;
}

/** First day of the current month, `YYYY-MM-DD`. */
export function monthStart(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Last day of the current month, `YYYY-MM-DD`. */
export function monthEnd(date = new Date()): string {
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(
    last.getDate()
  ).padStart(2, "0")}`;
}

/** Receipt lines normalised for insert, with period dates defaulted. */
export function normalizeReceiptLines(
  lines: ReceiptLineInput[],
  receiptDate: string,
  defaultCostCenterId: number | null
) {
  return lines.map((line, index) => {
    const fromDate = String(line.fromDate || monthStart(new Date(receiptDate)));
    const toDate = String(line.toDate || monthEnd(new Date(receiptDate)));
    return {
      serialNo: index + 1,
      doneeId: line.doneeId ? Number(line.doneeId) : null,
      category: String(line.category || "General Relief"),
      costCenterId: line.costCenterId ? Number(line.costCenterId) : defaultCostCenterId,
      amount: Number(line.amount || 0),
      fromDate,
      toDate,
      remarks: String(line.remarks || ""),
    };
  });
}

/** Builds the month-wise distribution schedule for one receipt. */
export function buildReceiptDistributions(input: {
  receiptId: number;
  donorId: number;
  costCenterId: number | null;
  lines: ReturnType<typeof normalizeReceiptLines>;
  lineIds: number[];
}) {
  const rows: Array<{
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

  input.lines.forEach((line, index) => {
    const lineId = input.lineIds[index];
    if (!lineId) return;
    for (const split of splitByMonth(line.amount, line.fromDate, line.toDate)) {
      rows.push({
        receiptId: input.receiptId,
        receiptLineId: lineId,
        donorId: input.donorId,
        doneeId: line.doneeId,
        costCenterId: line.costCenterId,
        monthKey: split.monthKey,
        monthLabel: split.monthLabel,
        amount: split.amount.toFixed(2),
        disbursedAmount: "0.00",
      });
    }
  });

  return rows;
}

/** Replaces every detail line and distribution row of an existing receipt. */
export async function rewriteReceiptLines(
  tx: PostingTx,
  input: {
    receiptId: number;
    donorId: number;
    costCenterId: number | null;
    receiptDate: string;
    lines: ReceiptLineInput[];
  }
) {
  await tx
    .delete(donationDistributions)
    .where(eq(donationDistributions.receiptId, input.receiptId));
  await tx
    .delete(donationReceiptLines)
    .where(eq(donationReceiptLines.receiptId, input.receiptId));

  const normalized = normalizeReceiptLines(
    input.lines,
    input.receiptDate,
    input.costCenterId
  );

  const inserted = await tx
    .insert(donationReceiptLines)
    .values(
      normalized.map((line) => ({
        receiptId: input.receiptId,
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
    receiptId: input.receiptId,
    donorId: input.donorId,
    costCenterId: input.costCenterId,
    lines: normalized,
    lineIds: inserted.map((row) => row.id),
  });

  if (distributions.length > 0) {
    await tx.insert(donationDistributions).values(distributions);
  }

  return {
    totalAmount: normalized.reduce((sum, line) => sum + line.amount, 0),
    lineCount: normalized.length,
  };
}

/**
 * Posts (or re-posts) the CRV/BRV voucher of a receipt.
 *
 * Never throws: returns `{ voucher: null, warning }` when the chart of accounts
 * is incomplete or the posting is rejected, so the caller can still keep the
 * receipt.
 */
export async function postReceiptVoucher(input: ReceiptVoucherInput): Promise<{
  voucher: { id: number; voucherNo: string } | null;
  warning: string;
}> {
  const vType = input.voucherType === "CRV" ? "CRV" : "BRV";
  const cashCode = vType === "CRV" ? "1000" : "1010";
  const incomeCode = input.donorType === "Zakat" ? "4010" : "4000";

  const cashAcc = await findAccountByCode(cashCode);
  const incAcc = await findAccountByCode(incomeCode);

  if (!cashAcc) {
    return {
      voucher: null,
      warning: `Receipt saved, but the ${vType === "CRV" ? "Cash" : "Bank"} account (${cashCode}) is missing from the chart of accounts. Create it, then use “Post voucher”.`,
    };
  }
  if (!incAcc) {
    return {
      voucher: null,
      warning: `Receipt saved, but the donation income account (${incomeCode}) is missing from the chart of accounts. Create it, then use “Post voucher”.`,
    };
  }
  if (input.totalAmount <= 0) {
    return { voucher: null, warning: "Receipt saved without a voucher: the total is zero." };
  }

  try {
    const voucher = await createVoucher({
      voucherType: vType,
      voucherDate: input.receiptDate,
      narration: `Donation receipt ${input.receiptNo} from ${input.donorName}`,
      sourceModule: "receipts",
      createdBy: input.createdBy,
      lines: [
        {
          accountId: cashAcc.id,
          debit: input.totalAmount,
          credit: 0,
          narration: `Receipt ${input.receiptNo} (${vType})`,
          costCenterId: input.costCenterId,
        },
        {
          accountId: incAcc.id,
          debit: 0,
          credit: input.totalAmount,
          narration: `Donation from ${input.donorName}`,
          partnerType: "donor",
          partnerId: input.donorId,
          partnerName: input.donorName,
          costCenterId: input.costCenterId,
        },
      ],
    });

    return { voucher: { id: voucher.id, voucherNo: voucher.voucherNo }, warning: "" };
  } catch (err) {
    return {
      voucher: null,
      warning: `Receipt saved, but the voucher could not be posted: ${
        err instanceof Error ? err.message : "unknown error"
      }`,
    };
  }
}

/** Finds donors by id, membership number or CNIC (used by CSV imports). */
export async function resolveDonorsByReference(
  references: Array<{ donorId?: unknown; membershipNo?: unknown; cnic?: unknown }>
) {
  const ids = new Set<number>();
  const membershipNos = new Set<string>();
  const cnics = new Set<string>();

  for (const ref of references) {
    const id = Number(ref.donorId);
    if (Number.isFinite(id) && id > 0) ids.add(id);
    const membership = String(ref.membershipNo ?? "").trim();
    if (membership) membershipNos.add(membership);
    const cnic = String(ref.cnic ?? "").trim();
    if (cnic) cnics.add(cnic);
  }

  const conditions = [];
  if (ids.size > 0) conditions.push(inArray(donors.id, Array.from(ids)));
  if (membershipNos.size > 0)
    conditions.push(inArray(donors.membershipNo, Array.from(membershipNos)));
  if (cnics.size > 0) conditions.push(inArray(donors.cnic, Array.from(cnics)));

  const found =
    conditions.length === 0
      ? []
      : await db
          .select({
            id: donors.id,
            name: donors.name,
            membershipNo: donors.membershipNo,
            cnic: donors.cnic,
            donorType: donors.donorType,
            mobile: donors.mobile,
            email: donors.email,
          })
          .from(donors)
          .where(or(...conditions));

  const byId = new Map<number, (typeof found)[number]>();
  const byMembership = new Map<string, (typeof found)[number]>();
  const byCnic = new Map<string, (typeof found)[number]>();

  for (const donor of found) {
    byId.set(donor.id, donor);
    if (donor.membershipNo) byMembership.set(donor.membershipNo.trim(), donor);
    if (donor.cnic) byCnic.set(donor.cnic.trim(), donor);
  }

  return (reference: { donorId?: unknown; membershipNo?: unknown; cnic?: unknown }) => {
    const id = Number(reference.donorId);
    if (Number.isFinite(id) && id > 0 && byId.has(id)) return byId.get(id)!;
    const membership = String(reference.membershipNo ?? "").trim();
    if (membership && byMembership.has(membership)) return byMembership.get(membership)!;
    const cnic = String(reference.cnic ?? "").trim();
    if (cnic && byCnic.has(cnic)) return byCnic.get(cnic)!;
    return null;
  };
}

/** Type helper so callers can reuse the receipts table type. */
export type ReceiptRow = typeof donationReceipts.$inferSelect;
