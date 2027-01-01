import { db } from "@/db";
import {
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  accounts,
} from "@/db/schema";
import { eq, like, sql, and } from "drizzle-orm";
import { moneyCents, validDate, today } from "./financial-validation";
import { inArray } from "drizzle-orm";
import type { AnyColumn } from "drizzle-orm";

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

/** Transaction handle handed to `db.transaction` callbacks. */
export type PostingTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Serialises number allocation for one prefix. The advisory lock is held until
 * the surrounding transaction commits, so two concurrent postings can never
 * compute the same sequence value.
 */
export async function lockNumberSequence(tx: PostingTx, key: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
}

/**
 * `max()` of the numeric suffix of `PREFIX-0007` values, ignoring malformed
 * numbers. Use together with `lockNumberSequence` inside a transaction to
 * allocate document numbers without races.
 */
export function maxNumericSuffix(column: AnyColumn, prefix: string) {
  const regexSpecials = ".*+?^${}()|[]\\";
  const escapedPrefix = Array.from(prefix)
    .map((ch) => (regexSpecials.includes(ch) ? `\\${ch}` : ch))
    .join("");
  return sql<string | null>`max(
    case
      when ${column} ~ ${`^${escapedPrefix}[0-9]{1,9}$`}
      then substring(${column} from ${prefix.length + 1}::int)::int
    end
  )`;
}

/**
 * Next voucher number for a type, e.g. `CRV-2026-0042`.
 *
 * Runs inside a transaction with a per-prefix advisory lock, so the read and the
 * insert that follows are serialised instead of racing.
 */
export async function generateNextVoucherNo(
  voucherType: string,
  tx: PostingTx, voucherDate=today()
): Promise<string> {
  const year = validDate(voucherDate).slice(0,4);
  const prefix = `${voucherType}-${year}-`;
  await lockNumberSequence(tx, `voucher:${prefix}`);

  const [row] = await tx
    .select({ value: maxNumericSuffix(vouchers.voucherNo, prefix) })
    .from(vouchers)
    .where(like(vouchers.voucherNo, `${prefix}%`));

  const nextSeq = (Number(row?.value ?? 0) || 0) + 1;
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

/** Validates double-entry rules; throws a user-facing message on failure. */
export function assertBalanced(lines: VoucherLineInput[]) {
  if(!Array.isArray(lines)||lines.length<2||lines.length>2500)throw new Error("A voucher must have 2–2500 lines.");
  let debit=0,credit=0;
  for(const line of lines){
    if(!Number.isSafeInteger(line.accountId)||line.accountId<=0)throw new Error("Each voucher line needs a valid account.");
    const dr=moneyCents(line.debit,"Debit"),cr=moneyCents(line.credit,"Credit");
    if((dr>0)===(cr>0))throw new Error("Each voucher line must have exactly one positive Debit or Credit.");
    debit+=dr;credit+=cr;
    if(!Number.isSafeInteger(debit)||!Number.isSafeInteger(credit))throw new Error("Voucher total exceeds allowed limits.");
    if(line.analytical?.length){
      const ids=new Set<number>();let total=0;
      for(const entry of line.analytical){
        if(!Number.isSafeInteger(entry.costCenterId)||entry.costCenterId<=0||ids.has(entry.costCenterId))throw new Error("Analytical cost centers must be valid and unique.");
        ids.add(entry.costCenterId);
        const pct=moneyCents(entry.percentage,"Analytical percentage",true);
        if(pct>10000)throw new Error("Analytical percentages cannot exceed 100%.");
        total+=pct;
      }
      if(total!==10000)throw new Error("Analytical distribution must sum to exactly 100%.");
    }
  }
  if(debit!==credit)throw new Error("Voucher is not balanced. Total Debit must equal Total Credit exactly.");
  moneyCents(debit/100,"Total Debit",true);
  return {totalDebit:debit/100,totalCredit:credit/100};
}

/**
 * Posts a balanced double-entry voucher.
 *
 * The header, all lines and every analytical split are written in a single
 * transaction with batched inserts, so a failure can never leave a half-posted
 * voucher behind and a 40-line voucher costs three round trips instead of 80.
 */
export async function createVoucher(
  input: CreateVoucherInput,
  existingTx?: PostingTx
) {
  if(!["CRV","CPV","BRV","BPV","JV","CV"].includes(input.voucherType))throw new Error("Unknown voucher type.");
  validDate(input.voucherDate,"Voucher date");
  const { totalDebit, totalCredit } = assertBalanced(input.lines);

  const post = async (tx: PostingTx) => {
    const ids=[...new Set(input.lines.map(l=>l.accountId))];
    const active=await tx.select({id:accounts.id}).from(accounts).where(and(inArray(accounts.id,ids),eq(accounts.active,true)));
    if(active.length!==ids.length)throw new Error("One or more voucher accounts do not exist.");
    let voucherNo=input.voucherNo?.trim();
    if(voucherNo&&input.sourceModule==="import"){
      const [conflict]=await tx.select({id:vouchers.id}).from(vouchers).where(eq(vouchers.voucherNo,voucherNo)).limit(1);
      if(conflict)voucherNo=undefined;
    }
    voucherNo ||= await generateNextVoucherNo(input.voucherType,tx,input.voucherDate);

    const [created] = await tx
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

    const insertedLines = await tx
      .insert(voucherLines)
      .values(
        input.lines.map((line, index) => ({
          voucherId: created.id,
          lineNo: index + 1,
          accountId: line.accountId,
          debit: (moneyCents(line.debit)/100).toFixed(2),
          credit: (moneyCents(line.credit)/100).toFixed(2),
          narration: line.narration || input.narration || "",
          partnerType: line.partnerType || "",
          partnerId: line.partnerId ?? null,
          partnerName: line.partnerName || "",
          costCenterId: line.costCenterId ?? null,
        }))
      )
      .returning({ id: voucherLines.id });

    const analyticalRows: Array<{
      voucherLineId: number;
      costCenterId: number;
      percentage: string;
      amount: string;
    }> = [];

    input.lines.forEach((line, index) => {
      const lineAmount = Number(line.debit || 0) || Number(line.credit || 0);
      const lineId = insertedLines[index]?.id;
      if (!lineId) return;

      if (line.analytical && line.analytical.length > 0) {
        let remaining=moneyCents(lineAmount);
        for (const [i,entry] of line.analytical.entries()) {
          const split=i===line.analytical.length-1?remaining:Math.min(remaining,Number(BigInt(moneyCents(lineAmount))*BigInt(moneyCents(entry.percentage))/10000n));
          remaining-=split;
          analyticalRows.push({
            voucherLineId: lineId,
            costCenterId: entry.costCenterId,
            percentage: Number(entry.percentage).toFixed(2),
            amount: (split/100).toFixed(2),
          });
        }
      } else if (line.costCenterId) {
        analyticalRows.push({
          voucherLineId: lineId,
          costCenterId: line.costCenterId,
          percentage: "100.00",
          amount: lineAmount.toFixed(2),
        });
      }
    });

    if (analyticalRows.length > 0) {
      await tx.insert(voucherAnalyticalLines).values(analyticalRows);
    }

    return created;
  };

  // Join the caller's transaction when one is supplied, so a receipt and its
  // voucher commit (or roll back) together.
  return existingTx ? post(existingTx) : db.transaction(post);
}

export async function findAccountByCode(code: string) {
  const [acc] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.code, code),eq(accounts.active,true)))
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
  const start = new Date(fromDate || today());
  const end = new Date(toDate || fromDate || today());

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    const d = Number.isNaN(start.getTime()) ? new Date() : start;
    const mk = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const ml = `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    return [{ monthKey: mk, monthLabel: ml, amount: Number(amount.toFixed(2)) }];
  }

  const months: Array<{ monthKey: string; monthLabel: string }> = [];
  let curYear = start.getUTCFullYear();
  let curMonth = start.getUTCMonth();
  const endYear = end.getUTCFullYear();
  const endMonth = end.getUTCMonth();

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
    if (months.length > 60) throw new Error("A donation release schedule cannot exceed 60 months.");
  }

  if (months.length === 0) {
    const mk = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
    const ml = `${MONTH_NAMES[start.getUTCMonth()]} ${start.getUTCFullYear()}`;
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
