import { db } from "@/db";
import {
  disbursementBatches,
  disbursementLines,
  donationDistributions,
  donationReceiptLines,
  donationReceipts,
  donees,
} from "@/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { toUserMessage } from "./api-errors";
import { moneyCents } from "./financial-validation";
import { createVoucher, findAccountByCode } from "@/lib/posting";
import { resolveDonorsByReference } from "@/lib/receipts";

/**
 * Reference resolution for welfare disbursements.
 *
 * Bank portals usually hand back a plain list of beneficiary membership
 * numbers. A disbursement line must point at the **donor** *and* at the
 * **donation receipt** that funds the payment, so this module turns a bare
 * membership list (or a CSV that already carries receipt numbers) into fully
 * referenced lines — before the batch is created or while it is being edited.
 */

export interface DisbursementLineInput {
  membershipNo?: unknown;
  donorId?: unknown;
  donorName?: unknown;
  cnic?: unknown;
  receiptNo?: unknown;
  receiptId?: unknown;
  doneeId?: unknown;
  doneeName?: unknown;
  paidAmount?: unknown;
  programName?: unknown;
  remarks?: unknown;
  instrumentNo?: unknown;
  instrumentDate?: unknown;
  /** `YYYY-MM` of the receipt's schedule this payment settles. */
  monthKey?: unknown;
  month?: unknown;
}

export interface ResolvedDisbursementLine {
  membershipNo: string;
  donorId: number;
  donorName: string;
  receiptId: number | null;
  receiptNo: string;
  receiptDate: string;
  doneeId: number | null;
  doneeName: string;
  doneeCategory: string;
  paidAmount: number;
  programName: string;
  remarks: string;
  instrumentNo: string;
  instrumentDate: string;
  /** `YYYY-MM` of the receipt's month-wise schedule this payment settles. */
  monthKey: string;
  /** Set when the row could not be linked to a donor. */
  error?: string;
}

/** One month of a receipt's release schedule, as the disbursement screen sees it. */
export interface ReceiptMonth {
  monthKey: string;
  monthLabel: string;
  amount: number;
  disbursedAmount: number;
  remaining: number;
}

export interface ResolveResult {
  lines: ResolvedDisbursementLine[];
  /** References that matched no donor (e.g. wrong membership numbers). */
  unresolved: Array<{ reference: string; reason: string }>;
}

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `2026-03` → `Mar 2026`. */
function labelOf(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  return `${MONTH_LABELS[Number(match[2]) - 1] ?? match[2]} ${match[1]}`;
}

/**
 * Month-wise release schedule of the given receipts, in month order.
 *
 * This is the bridge between a donation and the welfare payments it funds: a
 * donation that covers three months produces three schedule rows, and a payment
 * is made against one of them.
 */
export async function receiptSchedules(
  receiptIds: number[]
): Promise<Map<number, ReceiptMonth[]>> {
  const ids = Array.from(new Set(receiptIds.filter((id) => Number.isFinite(id) && id > 0)));
  const result = new Map<number, ReceiptMonth[]>();
  if (ids.length === 0) return result;

  const rows = await db
    .select({
      receiptId: donationDistributions.receiptId,
      monthKey: donationDistributions.monthKey,
      monthLabel: donationDistributions.monthLabel,
      amount: donationDistributions.amount,
      disbursedAmount: donationDistributions.disbursedAmount,
    })
    .from(donationDistributions)
    .where(inArray(donationDistributions.receiptId, ids))
    .orderBy(asc(donationDistributions.monthKey), asc(donationDistributions.id));

  for (const row of rows) {
    const month: ReceiptMonth = {
      monthKey: row.monthKey,
      monthLabel: row.monthLabel || labelOf(row.monthKey),
      amount: Number(row.amount || 0),
      disbursedAmount: Number(row.disbursedAmount || 0),
      remaining: 0,
    };
    month.remaining = Number((month.amount - month.disbursedAmount).toFixed(2));
    const list = result.get(row.receiptId) ?? [];
    const previous=list.find(m=>m.monthKey===month.monthKey);
    if(previous){previous.amount=Number((previous.amount+month.amount).toFixed(2));previous.disbursedAmount=Number((previous.disbursedAmount+month.disbursedAmount).toFixed(2));previous.remaining=Number((previous.amount-previous.disbursedAmount).toFixed(2));}else list.push(month);
    result.set(row.receiptId, list);
  }

  return result;
}

/**
 * Picks the month a payment settles: the one the operator asked for, otherwise
 * the earliest month that still has money left, otherwise the last month.
 */
export function pickMonth(
  schedule: ReceiptMonth[] | undefined,
  requested: unknown
): ReceiptMonth | null {
  if (!schedule || schedule.length === 0) return null;
  const wanted = String(requested ?? "").slice(0, 7);
  if (wanted) {
    const exact = schedule.find((month) => month.monthKey === wanted);
    return exact??null;
  }
  return schedule.find((month) => month.remaining > 0) ?? null;
}

/**
 * Resolves membership numbers / donor ids / CNICs into donor + receipt
 * references. When no receipt number is given the donor's latest active receipt
 * is used, which is what a monthly welfare payment normally settles.
 */
export async function resolveDisbursementLines(
  rows: DisbursementLineInput[]
): Promise<ResolveResult> {
  const resolveDonor = await resolveDonorsByReference(
    rows.map((row) => ({
      donorId: row.donorId,
      membershipNo: row.membershipNo,
      cnic: row.cnic,
    }))
  );

  const lines: ResolvedDisbursementLine[] = [];
  const unresolved: Array<{ reference: string; reason: string }> = [];

  const donorIds = new Set<number>();
  for (const row of rows) {
    const donor = resolveDonor({
      donorId: row.donorId,
      membershipNo: row.membershipNo,
      cnic: row.cnic,
    });
    if (donor) donorIds.add(donor.id);
  }

  // Receipts + their beneficiaries, fetched in two batched queries.
  const receiptRows =
    donorIds.size === 0
      ? []
      : await db
          .select({
            id: donationReceipts.id,
            receiptNo: donationReceipts.receiptNo,
            receiptDate: donationReceipts.receiptDate,
            donorId: donationReceipts.donorId,
            totalAmount: donationReceipts.totalAmount,
            status: donationReceipts.status,
          })
          .from(donationReceipts)
          .where(inArray(donationReceipts.donorId, Array.from(donorIds)))
          .orderBy(desc(donationReceipts.id));

  const receiptsByDonor = new Map<number, typeof receiptRows>();
  const receiptsByNo = new Map<string, (typeof receiptRows)[number]>();
  for (const receipt of receiptRows) {
    const list = receiptsByDonor.get(receipt.donorId) ?? [];
    list.push(receipt);
    receiptsByDonor.set(receipt.donorId, list);
    receiptsByNo.set(receipt.receiptNo.trim().toLowerCase(), receipt);
  }

  const receiptIds = receiptRows.map((receipt) => receipt.id);
  const schedules = await receiptSchedules(receiptIds);
  const lineRows =
    receiptIds.length === 0
      ? []
      : await db
          .select({
            receiptId: donationReceiptLines.receiptId,
            doneeId: donationReceiptLines.doneeId,
            category: donationReceiptLines.category,
            doneeName: donees.name,
          })
          .from(donationReceiptLines)
          .leftJoin(donees, eq(donationReceiptLines.doneeId, donees.id))
          .where(inArray(donationReceiptLines.receiptId, receiptIds))
          .orderBy(donationReceiptLines.id);

  const beneficiaryByReceipt = new Map<
    number,
    { doneeId: number | null; doneeName: string; category: string }
  >();
  for (const line of lineRows) {
    if (!beneficiaryByReceipt.has(line.receiptId)) {
      beneficiaryByReceipt.set(line.receiptId, {
        doneeId: line.doneeId,
        doneeName: line.doneeName || "",
        category: line.category || "",
      });
    }
  }

  for (const row of rows) {
    const reference =
      String(row.membershipNo ?? row.donorId ?? row.cnic ?? "").trim() || "(blank)";
    const donor = resolveDonor({
      donorId: row.donorId,
      membershipNo: row.membershipNo,
      cnic: row.cnic,
    });

    if (!donor) {
      unresolved.push({ reference, reason: "No donor with this membership number." });
      continue;
    }

    const explicitReceiptNo=String(row.receiptNo??"").trim();
    const explicitId=Number(row.receiptId??0);
    let receipt=explicitReceiptNo?receiptsByNo.get(explicitReceiptNo.toLowerCase()):explicitId?receiptRows.find(r=>r.id===explicitId):undefined;
    if(explicitReceiptNo||explicitId){
      if(!receipt||receipt.donorId!==donor.id||receipt.status!=="active"||(explicitId&&receipt.id!==explicitId)){
        unresolved.push({reference,reason:"Specified receipt does not belong to this donor or is not active."});continue;
      }
    }else{
      receipt=(receiptsByDonor.get(donor.id)??[]).find(r=>r.status==="active"&&(schedules.get(r.id)??[]).some(m=>m.remaining>0));
    }
    if(!receipt){unresolved.push({reference,reason:"No active receipt with available programme funds."});continue;}

    const beneficiary = receipt ? beneficiaryByReceipt.get(receipt.id) : undefined;
    const explicitDoneeId = row.doneeId ? Number(row.doneeId) : null;
    const month = receipt
      ? pickMonth(schedules.get(receipt.id), row.monthKey ?? row.month)
      : null;
    // A line settles a month, so it defaults to what that month still has open.
    // Only a receipt without any schedule falls back to the whole amount (that is
    // how imports behaved before schedules existed).
    const fallbackAmount = month ? month.remaining : receipt?.totalAmount;
    if(!month){unresolved.push({reference,reason:"Requested month is not available in the receipt schedule."});continue;}
    let amount:number;try{amount=moneyCents(row.paidAmount??fallbackAmount??0,"Payment amount",true)/100;}catch{unresolved.push({reference,reason:"Invalid or zero payment amount."});continue;}

    lines.push({
      membershipNo: (donor.membershipNo || "").trim() || String(donor.id),
      donorId: donor.id,
      donorName: donor.name,
      receiptId: receipt?.id ?? null,
      receiptNo: receipt?.receiptNo ?? "",
      receiptDate: receipt?.receiptDate ?? "",
      doneeId: explicitDoneeId ?? beneficiary?.doneeId ?? null,
      doneeName: String(row.doneeName ?? "") || beneficiary?.doneeName || "",
      doneeCategory: beneficiary?.category || "",
      paidAmount: amount,
      programName: String(row.programName ?? ""),
      remarks: String(row.remarks ?? ""),
      instrumentNo: String(row.instrumentNo ?? ""),
      instrumentDate: String(row.instrumentDate ?? ""),
      monthKey: month?.monthKey ?? "",
    });
  }

  return { lines, unresolved };
}

/** Chooses the receipt a line points at (used when attaching after upload). */
export async function attachLineReferences(
  lines: ResolvedDisbursementLine[]
): Promise<ResolvedDisbursementLine[]> {
  const missing = lines.filter((line) => !line.receiptId && line.donorId);
  if (missing.length === 0) return lines;

  const donorIds = Array.from(new Set(missing.map((line) => line.donorId)));
  const receipts = await db
    .select({
      id: donationReceipts.id,
      receiptNo: donationReceipts.receiptNo,
      receiptDate: donationReceipts.receiptDate,
      donorId: donationReceipts.donorId,
      totalAmount: donationReceipts.totalAmount,
      status: donationReceipts.status,
    })
    .from(donationReceipts)
    .where(
      and(inArray(donationReceipts.donorId, donorIds), eq(donationReceipts.status, "active"))
    )
    .orderBy(desc(donationReceipts.id));

  const latest = new Map<number, (typeof receipts)[number]>();
  for (const receipt of receipts) {
    if (!latest.has(receipt.donorId)) latest.set(receipt.donorId, receipt);
  }

  return lines.map((line) => {
    if (line.receiptId) return line;
    const receipt = latest.get(line.donorId);
    if (!receipt) return line;
    return {
      ...line,
      receiptId: receipt.id,
      receiptNo: receipt.receiptNo,
      receiptDate: receipt.receiptDate,
    };
  });
}

/**
 * Rebuilds `donationDistributions.disbursedAmount` from the paid batches.
 *
 * Recomputation instead of increments keeps the figure honest no matter how the
 * operator got there (approve → pay → cancel, delete a batch, edit the lines of
 * a paid batch, …). Money actually paid is allocated to the schedule months in
 * order; anything beyond a month's amount spills onto the last month so an
 * over-payment stays visible instead of being silently dropped.
 */
export async function syncDisbursedAmounts(receiptIds: number[]): Promise<void> {
  const ids = Array.from(new Set(receiptIds.filter((id) => Number.isFinite(id) && id > 0)));
  if (ids.length === 0) return;

  const paidLines = await db
    .select({
      receiptId: disbursementLines.receiptId,
      monthKey: disbursementLines.monthKey,
      paidAmount: disbursementLines.paidAmount,
    })
    .from(disbursementLines)
    .innerJoin(disbursementBatches, eq(disbursementLines.batchId, disbursementBatches.id))
    .where(
      and(eq(disbursementBatches.status, "paid"), inArray(disbursementLines.receiptId, ids))
    );

  const paidByMonth = new Map<string, number>();
  const legacyPaid = new Map<number, number>();

  for (const line of paidLines) {
    if (line.receiptId === null) continue;
    const paid = Number(line.paidAmount || 0);
    if (paid <= 0) continue;
    if (!line.monthKey) {
      // Payments from before the schedule existed: spread over the months in order.
      legacyPaid.set(
        line.receiptId,
        Number(((legacyPaid.get(line.receiptId) ?? 0) + paid).toFixed(2))
      );
      continue;
    }
    const key = `${line.receiptId}|${line.monthKey}`;
    paidByMonth.set(key, Number(((paidByMonth.get(key) ?? 0) + paid).toFixed(2)));
  }

  const rows = await db
    .select({
      id: donationDistributions.id,
      receiptId: donationDistributions.receiptId,
      monthKey: donationDistributions.monthKey,
      amount: donationDistributions.amount,
      disbursedAmount: donationDistributions.disbursedAmount,
    })
    .from(donationDistributions)
    .where(inArray(donationDistributions.receiptId, ids))
    .orderBy(asc(donationDistributions.monthKey), asc(donationDistributions.id));

  const byReceipt = new Map<number, typeof rows>();
  for (const row of rows) {
    const list = byReceipt.get(row.receiptId) ?? [];
    list.push(row);
    byReceipt.set(row.receiptId, list);
  }

  for (const [receiptId, list] of byReceipt.entries()) {
    // Money is applied month by month, in month order: whatever a month's
    // payments exceed is carried into the next month, so an early over-payment
    // is still visible as progress further down the schedule.
    let carry = legacyPaid.get(receiptId) ?? 0;
    const seenMonths = new Set<string>();

    for (const row of list) {
      if (!seenMonths.has(row.monthKey)) {
        seenMonths.add(row.monthKey);
        carry += paidByMonth.get(`${receiptId}|${row.monthKey}`) ?? 0;
      }
      const capacity = Math.max(0, Number(row.amount || 0));
      const take = Number(Math.min(capacity, Math.max(0, carry)).toFixed(2));
      carry = Number((carry - take).toFixed(2));
      if (take === Number(row.disbursedAmount || 0)) continue;
      await db
        .update(donationDistributions)
        .set({ disbursedAmount: take.toFixed(2) })
        .where(eq(donationDistributions.id, row.id));
    }

    // Paid beyond the whole schedule: keep it on the last month rather than
    // silently dropping the difference.
    if (carry > 0 && list.length > 0) {
      const last = list[list.length - 1];
      const value = Number((Number(last.amount || 0) + carry).toFixed(2));
      await db
        .update(donationDistributions)
        .set({ disbursedAmount: value.toFixed(2) })
        .where(eq(donationDistributions.id, last.id));
    }
  }
}

/**
 * Posts the payment voucher of a disbursement batch (CPV for cash, BPV for bank)
 * — `Dr 5000 Welfare Relief Expense`, `Cr 1000 Cash` / `1010 Bank`.
 *
 * Shared by the “Mark paid” action and the bank-portal CSV import, so both routes
 * post exactly the same entry. A missing chart-of-accounts row or a zero total is
 * returned as a readable `warning` instead of throwing: the batch is still
 * recorded, exactly like donation receipts.
 */
export async function postDisbursementVoucher(
  batch: {
    id: number;
    batchNo: string;
    title: string;
    batchDate: string;
    voucherType: string;
    costCenterId: number | null;
    totalAmount: string | number;
  },
  options: { createdBy: string }
): Promise<{ voucher: { id: number; voucherNo: string } | null; warning: string }> {
  const total = Number(batch.totalAmount || 0);
  if (total <= 0) {
    return { voucher: null, warning: "Batch saved without a voucher: the total is zero." };
  }

  const vType = batch.voucherType === "BPV" ? "BPV" : "CPV";
  const expAcc = await findAccountByCode("5000");
  const cashAcc = await findAccountByCode(vType === "CPV" ? "1000" : "1010");

  if (!expAcc || !cashAcc) {
    const missing = !expAcc ? "5000 Welfare Relief Expense" : vType === "CPV" ? "1000 Cash in Hand" : "1010 Bank";
    return {
      voucher: null,
      warning: `Batch saved, but the ${missing} account is missing from the chart of accounts. Create it, then mark the batch paid.`,
    };
  }

  const lines=await db.select().from(disbursementLines).where(eq(disbursementLines.batchId,batch.id)).orderBy(asc(disbursementLines.id));
  if(!lines.length)throw new Error("A paid batch must have lines.");
  const receipts=await db.select().from(donationReceipts).where(inArray(donationReceipts.id,[...new Set(lines.flatMap(l=>l.receiptId?[l.receiptId]:[]))]));
  const receiptMap=new Map(receipts.map(r=>[r.id,r]));
  const dist=await db.select().from(donationDistributions).where(inArray(donationDistributions.receiptId,[...receiptMap.keys()]));
  const remaining=new Map<string,number>();
  for(const row of dist){
    const key=row.receiptId+"|"+row.monthKey;
    remaining.set(key,(remaining.get(key)??0)+moneyCents(row.amount)-moneyCents(row.disbursedAmount));
  }
  let cents=0;
  for(const line of lines){
    const r=line.receiptId?receiptMap.get(line.receiptId):null;
    if(!r||r.status!=="active"||r.donorId!==line.donorId)throw new Error("Each paid line must reference an active receipt belonging to its donor.");
    const month=line.monthKey??"";
    const key=r.id+"|"+month;
    const amount=moneyCents(line.paidAmount,"Payment amount",true);
    const available=remaining.get(key)??0;
    if(amount>available)throw new Error("Payment exceeds available programme funds for receipt "+r.receiptNo+" / "+month+".");
    if(line.doneeId&&!dist.some(d=>d.receiptId===r.id&&d.monthKey===month&&d.doneeId===line.doneeId))throw new Error("Beneficiary does not belong to the receipt's release month.");
    remaining.set(key,available-amount);cents+=amount;
  }
  if(cents!==moneyCents(total,"Batch total",true))throw new Error("Batch header total does not match its lines.");

  try {
    const voucher = await createVoucher({
      voucherType: vType,
      voucherDate: batch.batchDate,
      narration: `Disbursement batch ${batch.batchNo}: ${batch.title}`,
      sourceModule: "disbursements",
      sourceId: batch.id,
      createdBy: options.createdBy,
      lines: [
        ...lines.map(line=>({
          accountId:expAcc.id,debit:moneyCents(line.paidAmount)/100,credit:0,
          narration:batch.title,partnerType:line.doneeId?"donee":"",
          partnerId:line.doneeId,partnerName:line.doneeName||"",
          costCenterId:line.costCenterId??batch.costCenterId,
        })),
        {
          accountId: cashAcc.id,
          debit: 0,
          credit: total,
          narration: `Paid batch ${batch.batchNo}`,
          costCenterId: batch.costCenterId,
        },
      ],
    });
    return { voucher: { id: voucher.id, voucherNo: voucher.voucherNo }, warning: "" };
  } catch (err) {
    return {
      voucher: null,
      warning: `Batch saved, but the voucher could not be posted: ${
        toUserMessage(err,"Posting failed")
      }`,
    };
  }
}

/**
 * Marks a batch paid and posts its voucher in one step — the completion of the
 * `draft → approved → paid` workflow.
 */
export async function payDisbursementBatch(
  batch: {
    id: number;
    batchNo: string;
    title: string;
    batchDate: string;
    voucherType: string;
    costCenterId: number | null;
    totalAmount: string | number;
  },
  options: { paidBy: string }
): Promise<{ row: typeof disbursementBatches.$inferSelect; warning: string }> {
  const posted = await postDisbursementVoucher(batch, { createdBy: options.paidBy });
  if(!posted.voucher)throw new Error("Batch not paid: "+posted.warning);

  const [updated] = await db
    .update(disbursementBatches)
    .set({
      status: "paid",
      proceededBy: options.paidBy,
      proceededAt: new Date(),
      voucherId: posted.voucher?.id ?? null,
      voucherNo: posted.voucher?.voucherNo || "",
    })
    .where(eq(disbursementBatches.id, batch.id))
    .returning();

  await syncDisbursedAmounts(await receiptIdsOfBatch(batch.id));

  return { row: updated, warning: posted.warning };
}

/** Receipts touched by a batch (needed to refresh what is still open). */
export async function receiptIdsOfBatch(batchId: number): Promise<number[]> {
  const rows = await db
    .select({ receiptId: disbursementLines.receiptId })
    .from(disbursementLines)
    .where(eq(disbursementLines.batchId, batchId));
  return rows
    .map((row) => Number(row.receiptId ?? 0))
    .filter((id) => Number.isFinite(id) && id > 0);
}
