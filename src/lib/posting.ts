import { db } from "@/db";
import {
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  accounts,
} from "@/db/schema";
import { eq, desc, like } from "drizzle-orm";

export interface VoucherLineInput {
  accountId: number;
  debit: number;
  credit: number;
  narration?: string;
  partnerType?: string;
  partnerId?: number | null;
  partnerName?: string;
  costCenterId?: number | null;
  analytical?: Array<{
    costCenterId: number;
    percentage: number;
  }>;
}

export interface CreateVoucherInput {
  voucherType: string; // CRV | CPV | BRV | BPV | JV | CV
  voucherDate: string;
  narration?: string;
  sourceModule?: string;
  sourceId?: number | null;
  createdBy?: string;
  voucherNo?: string;
  lines: VoucherLineInput[];
}

export async function generateNextVoucherNo(voucherType: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `${voucherType}-${year}-`;
  const existing = await db
    .select({ voucherNo: vouchers.voucherNo })
    .from(vouchers)
    .where(like(vouchers.voucherNo, `${prefix}%`))
    .orderBy(desc(vouchers.id))
    .limit(1);

  if (existing.length === 0) {
    return `${prefix}0001`;
  }
  const lastNo = existing[0].voucherNo;
  const parts = lastNo.split("-");
  const seq = parseInt(parts[parts.length - 1] || "0", 10);
  const nextSeq = Number.isFinite(seq) ? seq + 1 : 1;
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function createVoucher(input: CreateVoucherInput) {
  if (!input.lines || input.lines.length < 2) {
    throw new Error("A double-entry voucher must have at least two lines.");
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of input.lines) {
    const d = Number(line.debit || 0);
    const c = Number(line.credit || 0);
    if (d < 0 || c < 0) {
      throw new Error("Debit and Credit amounts cannot be negative.");
    }
    if (d === 0 && c === 0) {
      throw new Error("Each voucher line must have either a Debit or Credit amount.");
    }
    if (d > 0 && c > 0) {
      throw new Error("A single line cannot have both Debit and Credit amounts.");
    }
    totalDebit += d;
    totalCredit += c;

    if (line.analytical && line.analytical.length > 0) {
      const pctSum = line.analytical.reduce(
        (acc, a) => acc + Number(a.percentage || 0),
        0
      );
      if (Math.abs(pctSum - 100) > 0.05) {
        throw new Error(
          `Analytical distribution percentages must sum to 100% (got ${pctSum.toFixed(2)}%).`
        );
      }
    }
  }

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(
      `Voucher is not balanced. Total Debit (${totalDebit.toFixed(
        2
      )}) must equal Total Credit (${totalCredit.toFixed(2)}).`
    );
  }

  const voucherNo = input.voucherNo || (await generateNextVoucherNo(input.voucherType));

  const [created] = await db
    .insert(vouchers)
    .values({
      voucherNo,
      voucherType: input.voucherType,
      voucherDate: input.voucherDate,
      narration: input.narration || "",
      totalDebit: totalDebit.toFixed(2),
      totalCredit: totalCredit.toFixed(2),
      status: "posted",
      sourceModule: input.sourceModule || "accounting",
      sourceId: input.sourceId ?? null,
      createdBy: input.createdBy || "System",
    })
    .returning();

  for (let i = 0; i < input.lines.length; i++) {
    const line = input.lines[i];
    const d = Number(line.debit || 0);
    const c = Number(line.credit || 0);
    const [insertedLine] = await db
      .insert(voucherLines)
      .values({
        voucherId: created.id,
        lineNo: i + 1,
        accountId: line.accountId,
        debit: d.toFixed(2),
        credit: c.toFixed(2),
        narration: line.narration || input.narration || "",
        partnerType: line.partnerType || "",
        partnerId: line.partnerId ?? null,
        partnerName: line.partnerName || "",
        costCenterId: line.costCenterId ?? null,
      })
      .returning();

    const lineAmount = d > 0 ? d : c;
    if (line.analytical && line.analytical.length > 0) {
      for (const a of line.analytical) {
        const analAmt = (lineAmount * Number(a.percentage)) / 100;
        await db.insert(voucherAnalyticalLines).values({
          voucherLineId: insertedLine.id,
          costCenterId: a.costCenterId,
          percentage: Number(a.percentage).toFixed(2),
          amount: analAmt.toFixed(2),
        });
      }
    } else if (line.costCenterId) {
      await db.insert(voucherAnalyticalLines).values({
        voucherLineId: insertedLine.id,
        costCenterId: line.costCenterId,
        percentage: "100.00",
        amount: lineAmount.toFixed(2),
      });
    }
  }

  return created;
}

export async function findAccountByCode(code: string) {
  const [acc] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.code, code))
    .limit(1);
  return acc || null;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function splitByMonth(
  amount: number,
  fromDate: string,
  toDate: string
): Array<{ monthKey: string; monthLabel: string; amount: number }> {
  const start = new Date(fromDate || new Date().toISOString().slice(0, 10));
  const end = new Date(toDate || fromDate || new Date().toISOString().slice(0, 10));

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    const d = Number.isNaN(start.getTime()) ? new Date() : start;
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const ml = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    return [{ monthKey: mk, monthLabel: ml, amount: Number(amount.toFixed(2)) }];
  }

  const months: Array<{ monthKey: string; monthLabel: string }> = [];
  let curYear = start.getFullYear();
  let curMonth = start.getMonth();
  const endYear = end.getFullYear();
  const endMonth = end.getMonth();

  while (curYear < endYear || (curYear === endYear && curMonth <= endMonth)) {
    months.push({
      monthKey: `${curYear}-${String(curMonth + 1).padStart(2, "0")}`,
      monthLabel: `${MONTH_NAMES[curMonth]} ${curYear}`,
    });
    curMonth++;
    if (curMonth > 11) {
      curMonth = 0;
      curYear++;
    }
    if (months.length > 60) break; // safety guard
  }

  if (months.length === 0) {
    const mk = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
    const ml = `${MONTH_NAMES[start.getMonth()]} ${start.getFullYear()}`;
    return [{ monthKey: mk, monthLabel: ml, amount: Number(amount.toFixed(2)) }];
  }

  const baseShare = Math.floor((amount / months.length) * 100) / 100;
  const remainder = Number((amount - baseShare * months.length).toFixed(2));

  return months.map((m, idx) => ({
    monthKey: m.monthKey,
    monthLabel: m.monthLabel,
    amount: idx === months.length - 1 ? Number((baseShare + remainder).toFixed(2)) : baseShare,
  }));
}
