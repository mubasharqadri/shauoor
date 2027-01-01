import { db } from "@/db";
import {
  donationDistributions,
  donationReceiptLines,
  donors,
  type donationReceipts,
} from "@/db/schema";
import { toUserMessage } from "./api-errors";
import { moneyCents,validDate } from "./financial-validation";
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

/** One month of a receipt line's release schedule. */
/** Income account used for NGO running-cost money. */
export const NGO_INCOME_CODE = "4030";

export interface ReceiptMonthInput {
  monthKey?: unknown;
  amount?: unknown;
}

export interface ReceiptLineInput {
  doneeId?: unknown;
  category?: unknown;
  costCenterId?: unknown;
  amount?: unknown;
  fromDate?: unknown;
  toDate?: unknown;
  remarks?: unknown;
  /** Explicit month-wise amounts; omitted → equal split across the period. */
  months?: ReceiptMonthInput[];
}

export interface ReceiptVoucherInput {
  receiptId?:number;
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
  /** `Program` (default) or `NGO Operations`. */
  purpose?: string;
  /** Money kept for the NGO's own running costs. */
  adminShareAmount?: number;
  /** Money that actually reaches beneficiaries. */
  programAmount?: number;
}

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `2026-03` → `Mar 2026`. */
export function monthLabelFor(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const monthIndex = Number(match[2]) - 1;
  return `${MONTH_LABELS[monthIndex] ?? match[2]} ${match[1]}`;
}

/** True for a well-formed `YYYY-MM` key. */
export function isValidMonthKey(value: unknown): boolean {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Normalises the purpose field of a receipt. */
export function normalizePurpose(value: unknown): "Program" | "NGO Operations" {
  const text = String(value ?? "").trim().toLowerCase();
  return text === "ngo operations" || text === "ngo" || text === "operations"
    ? "NGO Operations"
    : "Program";
}

/**
 * Splits a donation into the beneficiary programme part and the NGO's own
 * running-cost share.
 *
 * Rules:
 *  - `NGO Operations` receipts are 100 % core funding (no beneficiary lines).
 *  - A percentage between 0 and 100 is applied to the gross amount; the cent is
 *    kept on the programme side, so the two parts always add up exactly.
 */
export function resolveNgoShare(input: {
  totalAmount: number;
  adminSharePercent?: unknown;
  purpose?: unknown;
}): { purpose: "Program" | "NGO Operations"; percent: number; adminShare: number; program: number } {
  const total = moneyCents(input.totalAmount,"Receipt total",true)/100;
  const purpose = normalizePurpose(input.purpose);

  if (purpose === "NGO Operations") {
    return { purpose, percent: 100, adminShare: total, program: 0 };
  }

  const rawPercent = moneyCents(input.adminSharePercent??0,"NGO percentage")/100;
  if(rawPercent>100)throw new Error("NGO percentage cannot exceed 100%.");
  const percent = Number.isFinite(rawPercent)
    ? Math.min(100, Math.max(0, Number(rawPercent.toFixed(2))))
    : 0;
  const adminShare = Number(((total * percent) / 100).toFixed(2));
  const program = Number((total - adminShare).toFixed(2));
  return { purpose, percent, adminShare, program };
}

/** Money of one line that is available for beneficiaries (gross − NGO share). */
export function netLineAmount(amount: number, adminPercent: number): number {
  const gross = Number(Math.max(0, amount || 0).toFixed(2));
  const percent = Number.isFinite(adminPercent) ? Math.min(100, Math.max(0, adminPercent)) : 0;
  return Number(((gross * (100 - percent)) / 100).toFixed(2));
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
    const fromDate = validDate(line.fromDate || monthStart(new Date(receiptDate)),"From date");
    const toDate = validDate(line.toDate || monthEnd(new Date(receiptDate)),"To date");
    if(toDate<fromDate)throw new Error("Receipt period ends before its start.");
    return {
      serialNo: index + 1,
      doneeId: line.doneeId ? Number(line.doneeId) : null,
      category: String(line.category || "General Relief"),
      costCenterId: line.costCenterId ? Number(line.costCenterId) : defaultCostCenterId,
      amount: moneyCents(line.amount,"Receipt line amount",true)/100,
      fromDate,
      toDate,
      remarks: String(line.remarks || ""),
      months: Array.isArray(line.months) ? line.months : undefined,
    };
  });
}

/** Nearest whole month that stays inside the line's period (for added rows). */
function clampMonthKey(monthKey: string, fromDate: string, toDate: string): string {
  const from = monthStart(new Date(fromDate));
  const to = monthEnd(new Date(toDate));
  const first = from.slice(0, 7);
  const last = to.slice(0, 7);
  if (monthKey < first) return first;
  if (monthKey > last) return last;
  return monthKey;
}

/**
 * Month-wise schedule of a single line.
 *
 * When the operator has typed or edited the month amounts we keep exactly what
 * was entered (that is the point of the feature: a donation may be released
 * unevenly, e.g. 60 % in the first month and the rest later). Otherwise the
 * amount is split equally, with the rounding remainder on the last month — the
 * behaviour every existing receipt already has.
 *
 * Explicit rows are aligned to the line total: whatever the operator typed is
 * used as the shape of the schedule and the last month absorbs the difference,
 * so a schedule can never disagree with the receipt line it belongs to.
 */
export function scheduleForLine(line: {
  amount: number;
  fromDate: string;
  toDate: string;
  months?: ReceiptMonthInput[];
}): Array<{ monthKey: string; monthLabel: string; amount: number }> {
  const explicit=line.months??[];
  if(!explicit.length)return splitByMonth(line.amount,line.fromDate,line.toDate);
  const merged=new Map<string,number>();
  for(const month of explicit){
    const key=String(month.monthKey??"");
    if(!isValidMonthKey(key)||clampMonthKey(key,line.fromDate,line.toDate)!==key)throw new Error("A release month must fall within the receipt period.");
    const cents=moneyCents(month.amount,"Release amount");
    merged.set(key,(merged.get(key)??0)+cents);
  }
  const total=moneyCents(line.amount,"Net programme amount"),weight=[...merged.values()].reduce((a,b)=>a+b,0);
  if(weight<=0)throw new Error("Release schedule must have a positive amount.");
  let remaining=total;
  const keys=[...merged.keys()].sort();
  return keys.map((monthKey,index)=>{
    const part=index===keys.length-1?remaining:Math.min(remaining,Number(BigInt(total)*BigInt(merged.get(monthKey)!)/BigInt(weight)));
    remaining-=part;
    return {monthKey,monthLabel:monthLabelFor(monthKey),amount:part/100};
  });

}

/**
 * Builds the month-wise distribution schedule for one receipt.
 *
 * Only the money that reaches beneficiaries is scheduled: when the NGO keeps a
 * share of the donation, every line releases `amount × (100 − share)`. The cent
 * left over by per-line rounding is pushed onto the last line so the schedule
 * always adds up to the receipt's `programAmount` exactly.
 */
export function buildReceiptDistributions(input: {
  receiptId: number;
  donorId: number;
  costCenterId: number | null;
  lines: ReturnType<typeof normalizeReceiptLines>;
  lineIds: number[];
  adminSharePercent?: number;
  programAmount?: number;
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

  const percent = Number.isFinite(input.adminSharePercent ?? 0)
    ? Math.min(100, Math.max(0, Number(input.adminSharePercent)))
    : 0;
  const nets = input.lines.map((line) => netLineAmount(line.amount, percent));

  if (percent > 0 && input.programAmount !== undefined) {
    const target = Number(Math.max(0, input.programAmount).toFixed(2));
    const drift = Number((target - nets.reduce((sum, net) => sum + net, 0)).toFixed(2));
    if (drift !== 0) {
      const lastIndex = nets.map((net) => net > 0).lastIndexOf(true);
      if (lastIndex >= 0) nets[lastIndex] = Number((nets[lastIndex] + drift).toFixed(2));
    }
  }

  input.lines.forEach((line, index) => {
    const lineId = input.lineIds[index];
    if (!lineId) return;
    const net = nets[index] ?? line.amount;
    if (net <= 0) return;
    for (const split of scheduleForLine({ ...line, amount: net })) {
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
    purpose?: unknown;
    adminSharePercent?: unknown;
    /** Header amount, used when the receipt is core (NGO operations) funding. */
    amount?: unknown;
  }
) {
  const purpose = normalizePurpose(input.purpose);

  // Payments already released against a month are the one thing an edit must not
  // forget: the schedule rows are rebuilt from scratch, so the paid figures are
  // carried over month by month.
  const existingRows = await tx
    .select({
      monthKey: donationDistributions.monthKey,
      disbursedAmount: donationDistributions.disbursedAmount,
      amount: donationDistributions.amount,
    })
    .from(donationDistributions)
    .where(eq(donationDistributions.receiptId, input.receiptId));

  const paidByMonth = new Map<string, number>();
  for (const row of existingRows) {
    const paid = Number(row.disbursedAmount || 0);
    if (paid > 0) {
      paidByMonth.set(row.monthKey, Number(((paidByMonth.get(row.monthKey) ?? 0) + paid).toFixed(2)));
    }
  }

  if(paidByMonth.size)throw new Error("This receipt has already funded payments; cancel/reconcile those payments before editing its schedule.");
  await tx
    .delete(donationDistributions)
    .where(eq(donationDistributions.receiptId, input.receiptId));
  await tx
    .delete(donationReceiptLines)
    .where(eq(donationReceiptLines.receiptId, input.receiptId));

  const normalized = normalizeReceiptLines(
    purpose === "NGO Operations" ? [] : input.lines,
    input.receiptDate,
    input.costCenterId
  );

  const lineTotal = Number(
    normalized.reduce((sum, line) => sum + line.amount, 0).toFixed(2)
  );
  const gross =
    purpose === "NGO Operations"
      ? Number((Number(input.amount) > 0 ? Number(input.amount) : 0).toFixed(2))
      : lineTotal;
  const share = resolveNgoShare({
    totalAmount: gross,
    adminSharePercent: input.adminSharePercent,
    purpose,
  });

  const inserted =
    normalized.length === 0
      ? []
      : await tx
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
    adminSharePercent: share.percent,
    programAmount: share.program,
  }).map((row) => ({
    ...row,
    disbursedAmount: (paidByMonth.get(row.monthKey) ?? 0).toFixed(2),
  }));

  if (distributions.length > 0) {
    await tx.insert(donationDistributions).values(distributions);
  }

  return {
    totalAmount: gross,
    programAmount: share.program,
    adminShareAmount: share.adminShare,
    adminSharePercent: share.percent,
    purpose: share.purpose,
    lineCount: normalized.length,
  };
}

export async function postReceiptVoucher(input: ReceiptVoucherInput): Promise<{
  voucher: { id: number; voucherNo: string } | null;
  warning: string;
}> {
  const vType = input.voucherType === "CRV" ? "CRV" : "BRV";
  const cashCode = vType === "CRV" ? "1000" : "1010";
  const isNgoPurpose = normalizePurpose(input.purpose) === "NGO Operations";
  const incomeCode = isNgoPurpose
    ? NGO_INCOME_CODE
    : input.donorType === "Zakat"
      ? "4010"
      : "4000";

  const gross = Number((input.totalAmount || 0).toFixed(2));
  const adminShare = Number(Math.min(gross, Math.max(0, input.adminShareAmount || 0)).toFixed(2));
  const program = Number((gross - adminShare).toFixed(2));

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

  // Money kept for running the NGO is income in its own right, so it gets its
  // own credit line: programme donations must not look inflated in reports.
  const overheadAcc =
    !isNgoPurpose && adminShare > 0 && program > 0
      ? await findAccountByCode(NGO_INCOME_CODE)
      : null;
  if (!isNgoPurpose && adminShare > 0 && program > 0 && !overheadAcc) {
    return {
      voucher: null,
      warning: `Receipt saved, but the NGO operations income account (${NGO_INCOME_CODE}) is missing from the chart of accounts. Create it, then use “Post voucher”.`,
    };
  }

  const incomeLines =
    isNgoPurpose || adminShare <= 0 || !overheadAcc
      ? [
          {
            accountId: incAcc.id,
            debit: 0,
            credit: gross,
            narration: isNgoPurpose
              ? `NGO operations donation from ${input.donorName}`
              : `Donation from ${input.donorName}`,
            partnerType: "donor",
            partnerId: input.donorId,
            partnerName: input.donorName,
            costCenterId: input.costCenterId,
          },
        ]
      : [
          {
            accountId: incAcc.id,
            debit: 0,
            credit: program,
            narration: `Programme donation from ${input.donorName}`,
            partnerType: "donor",
            partnerId: input.donorId,
            partnerName: input.donorName,
            costCenterId: input.costCenterId,
          },
          {
            accountId: overheadAcc.id,
            debit: 0,
            credit: adminShare,
            narration: `NGO operations share ${input.receiptNo}`,
            costCenterId: input.costCenterId,
          },
        ];

  try {
    const voucher = await createVoucher({
      voucherType: vType,
      voucherDate: input.receiptDate,
      narration: `Donation receipt ${input.receiptNo} from ${input.donorName}`,
      sourceModule: "receipts",
      sourceId:input.receiptId??null,
      createdBy: input.createdBy,
      lines: [
        {
          accountId: cashAcc.id,
          debit: gross,
          credit: 0,
          narration: `Receipt ${input.receiptNo} (${vType})`,
          costCenterId: input.costCenterId,
        },
        ...incomeLines,
      ],
    });

    return { voucher: { id: voucher.id, voucherNo: voucher.voucherNo }, warning: "" };
  } catch (err) {
    return {
      voucher: null,
      warning: `Receipt saved, but the voucher could not be posted: ${
        toUserMessage(err,"Posting failed")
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
  const byMembership = new Map<string, (typeof found)[number] | null>();
  const byCnic = new Map<string, (typeof found)[number] | null>();

  for (const donor of found) {
    byId.set(donor.id, donor);
    if (donor.membershipNo) {const key=donor.membershipNo.trim();byMembership.set(key,byMembership.has(key)?null:donor);}
    if (donor.cnic) {const key=donor.cnic.trim();byCnic.set(key,byCnic.has(key)?null:donor);}
  }

  return (reference: { donorId?: unknown; membershipNo?: unknown; cnic?: unknown }) => {
    const matches:Array<(typeof found)[number]|null|undefined>=[];
    const id=String(reference.donorId??"").trim();
    if(id)matches.push(byId.get(Number(id)));
    const membership=String(reference.membershipNo??"").trim();
    if(membership)matches.push(byMembership.get(membership));
    const cnic=String(reference.cnic??"").trim();
    if(cnic)matches.push(byCnic.get(cnic));
    const first=matches[0];
    return first&&matches.every(m=>m?.id===first.id)?first:null;
  };
}

/** Type helper so callers can reuse the receipts table type. */
export type ReceiptRow = typeof donationReceipts.$inferSelect;
