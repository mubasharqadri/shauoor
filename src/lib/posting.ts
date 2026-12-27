import { db } from "@/db";
import {
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  accounts,
} from "@/db/schema";
import { eq, like, sql } from "drizzle-orm";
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
      when ${column} ~ ${`^${escapedPrefix}[0-9]+$`}
      then substring(${column} from ${prefix.length + 1})::int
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
  tx: PostingTx
): Promise<string> {
  const year = new Date().getFullYear();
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
function assertBalanced(lines: VoucherLineInput[]): {
  totalDebit: number;
  totalCredit: number;
} {
  if (!lines || lines.length < 2) {
    throw new Error("A double-entry voucher must have at least two lines.");
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    const debit = Number(line.debit || 0);
    const credit = Number(line.credit || 0);
    if (debit < 0 || credit < 0) {
      throw new Error("Debit and Credit amounts cannot be negative.");
    }
    if (debit === 0 && credit === 0) {
      throw new Error("Each voucher line must have either a Debit or Credit amount.");
    }
    if (debit > 0 && credit > 0) {
      throw new Error("A single line cannot have both Debit and Credit amounts.");
    }
    totalDebit += debit;
    totalCredit += credit;

    if (line.analytical && line.analytical.length > 0) {
      const pctSum = line.analytical.reduce(
        (acc, entry) => acc + Number(entry.percentage || 0),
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

  return { totalDebit, totalCredit };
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
  const { totalDebit, totalCredit } = assertBalanced(input.lines);

  const post = async (tx: PostingTx) => {
    const voucherNo =
      input.voucherNo || (await generateNextVoucherNo(input.voucherType, tx));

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
          debit: Number(line.debit || 0).toFixed(2),
          credit: Number(line.credit || 0).toFixed(2),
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
        for (const entry of line.analytical) {
          analyticalRows.push({
            voucherLineId: lineId,
            costCenterId: entry.costCenterId,
            percentage: Number(entry.percentage).toFixed(2),
            amount: ((lineAmount * Number(entry.percentage)) / 100).toFixed(2),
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
