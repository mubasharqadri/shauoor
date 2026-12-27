import { db } from "@/db";
import {
  accounts,
  costCenters,
  vouchers,
  voucherAnalyticalLines,
  voucherLines,
} from "@/db/schema";
import { and, asc, eq, gte, lt, lte, ne } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { todayIso } from "./list-query";

/**
 * General Ledger.
 *
 * The GL is the heart of double-entry bookkeeping: for one account it lists
 * every posting in date order, carries the running balance forward from the
 * opening balance and slices the movements two more ways —
 *
 *  · **partner** (donor / donee / vendor sub-ledger), and
 *  · **analytical distribution** (cost-centre split of each line),
 *
 * which is what the auditors and the programme managers ask for.
 */

export interface LedgerLine {
  lineId: number;
  voucherId: number;
  voucherNo: string;
  voucherType: string;
  voucherDate: string;
  voucherNarration: string;
  narration: string;
  debit: number;
  credit: number;
  /** Running balance (debit-positive) after this line. */
  balance: number;
  partnerType: string;
  partnerName: string;
  costCenterName: string;
  analyticalText: string;
  analytical: Array<{ costCenterName: string; costCenterId: number; percentage: number; amount: number }>;
}

export interface GeneralLedgerResult {
  account: {
    id: number;
    code: string;
    name: string;
    type: string;
    isControl: boolean;
    partnerClass: string;
  };
  fromDate: string;
  toDate: string;
  openingBalance: number;
  lines: LedgerLine[];
  totals: { debit: number; credit: number };
  closingBalance: number;
  /** Debit-positive means the account carries a debit balance. */
  balanceLabel: "Dr" | "Cr";
  partners: Array<{
    partnerType: string;
    partnerName: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
  analytical: Array<{
    costCenterId: number | null;
    name: string;
    debit: number;
    credit: number;
    net: number;
  }>;
  filters: {
    partnerType: string;
    partnerName: string;
    costCenterId: number | null;
  };
}

const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const isIsoDate = (value: string | null): value is string =>
  Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));

export interface GeneralLedgerOptions {
  accountId: number;
  fromDate?: string | null;
  toDate?: string | null;
  partnerType?: string | null;
  partnerName?: string | null;
  costCenterId?: number | null;
}

export async function computeGeneralLedger(
  options: GeneralLedgerOptions
): Promise<GeneralLedgerResult> {
  const [account] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.id, options.accountId))
    .limit(1);

  if (!account) throw new Error("Account not found in the chart of accounts.");

  const fromDate = isIsoDate(options.fromDate ?? null)
    ? (options.fromDate as string)
    : `${new Date().getFullYear()}-01-01`;
  const toDate = isIsoDate(options.toDate ?? null) ? (options.toDate as string) : todayIso();
  const partnerType = (options.partnerType ?? "").trim();
  const partnerName = (options.partnerName ?? "").trim();
  const costCenterId = options.costCenterId ? Number(options.costCenterId) : null;

  const baseWhere = (extra: SQL[] = []) =>
    and(
      eq(voucherLines.accountId, account.id),
      ne(vouchers.status, "cancelled"),
      ...extra
    );

  /* ----------------------------- opening balance ---------------------------- */
  const openingRows = await db
    .select({
      debit: voucherLines.debit,
      credit: voucherLines.credit,
    })
    .from(voucherLines)
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
    .where(baseWhere([lt(vouchers.voucherDate, fromDate)]));

  const openingBalance = round2(
    openingRows.reduce((sum, row) => sum + num(row.debit) - num(row.credit), 0)
  );

  /* ------------------------------ period lines ------------------------------ */
  const lineWhere: SQL[] = [
    gte(vouchers.voucherDate, fromDate) as SQL,
    lte(vouchers.voucherDate, toDate) as SQL,
  ];
  if (partnerType) lineWhere.push(eq(voucherLines.partnerType, partnerType) as SQL);
  if (partnerName) lineWhere.push(eq(voucherLines.partnerName, partnerName) as SQL);

  const rawLines = await db
    .select({
      lineId: voucherLines.id,
      lineNo: voucherLines.lineNo,
      debit: voucherLines.debit,
      credit: voucherLines.credit,
      narration: voucherLines.narration,
      partnerType: voucherLines.partnerType,
      partnerName: voucherLines.partnerName,
      costCenterId: voucherLines.costCenterId,
      costCenterName: costCenters.name,
      voucherId: vouchers.id,
      voucherNo: vouchers.voucherNo,
      voucherType: vouchers.voucherType,
      voucherDate: vouchers.voucherDate,
      voucherNarration: vouchers.narration,
    })
    .from(voucherLines)
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
    .leftJoin(costCenters, eq(voucherLines.costCenterId, costCenters.id))
    .where(baseWhere(lineWhere))
    .orderBy(asc(vouchers.voucherDate), asc(vouchers.voucherNo), asc(voucherLines.lineNo));

  /* -------------------------- analytical distribution ------------------------ */
  const analyticalRows = await db
    .select({
      voucherLineId: voucherAnalyticalLines.voucherLineId,
      costCenterId: voucherAnalyticalLines.costCenterId,
      costCenterName: costCenters.name,
      percentage: voucherAnalyticalLines.percentage,
      amount: voucherAnalyticalLines.amount,
    })
    .from(voucherAnalyticalLines)
    .innerJoin(costCenters, eq(voucherAnalyticalLines.costCenterId, costCenters.id));

  const analyticalByLine = new Map<number, typeof analyticalRows>();
  for (const row of analyticalRows) {
    const list = analyticalByLine.get(row.voucherLineId) ?? [];
    list.push(row);
    analyticalByLine.set(row.voucherLineId, list);
  }

  /* -------------------------------- assemble -------------------------------- */
  let running = openingBalance;
  const lines: LedgerLine[] = [];

  for (const row of rawLines) {
    const analytics = analyticalByLine.get(row.lineId) ?? [];

    // Cost-centre filter: the line's own centre or one of its analytical splits.
    if (
      costCenterId &&
      Number(row.costCenterId ?? 0) !== costCenterId &&
      !analytics.some((entry) => entry.costCenterId === costCenterId)
    ) {
      continue;
    }

    const debit = num(row.debit);
    const credit = num(row.credit);
    running = round2(running + debit - credit);

    lines.push({
      lineId: row.lineId,
      voucherId: row.voucherId,
      voucherNo: row.voucherNo,
      voucherType: row.voucherType,
      voucherDate: row.voucherDate,
      voucherNarration: row.voucherNarration ?? "",
      narration: row.narration ?? "",
      debit,
      credit,
      balance: running,
      partnerType: row.partnerType ?? "",
      partnerName: row.partnerName ?? "",
      costCenterName: row.costCenterName ?? "",
      analyticalText: analytics
        .map((entry) => `${entry.costCenterName} (${num(entry.percentage)}%)`)
        .join(", "),
      analytical: analytics.map((entry) => ({
        costCenterName: entry.costCenterName ?? "",
        costCenterId: entry.costCenterId,
        percentage: num(entry.percentage),
        amount: num(entry.amount),
      })),
    });
  }

  const totals = {
    debit: round2(lines.reduce((sum, line) => sum + line.debit, 0)),
    credit: round2(lines.reduce((sum, line) => sum + line.credit, 0)),
  };
  const closingBalance = round2(openingBalance + totals.debit - totals.credit);

  /* ------------------------------ partner split ----------------------------- */
  const partnerMap = new Map<
    string,
    { partnerType: string; partnerName: string; debit: number; credit: number }
  >();
  for (const line of lines) {
    if (!line.partnerName) continue;
    const key = `${line.partnerType}|${line.partnerName}`;
    const entry =
      partnerMap.get(key) ??
      { partnerType: line.partnerType, partnerName: line.partnerName, debit: 0, credit: 0 };
    entry.debit += line.debit;
    entry.credit += line.credit;
    partnerMap.set(key, entry);
  }

  const partners = Array.from(partnerMap.values())
    .map((entry) => ({
      ...entry,
      debit: round2(entry.debit),
      credit: round2(entry.credit),
      balance: round2(entry.debit - entry.credit),
    }))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));

  /* ----------------------------- analytical split --------------------------- */
  const costMap = new Map<
    string,
    { costCenterId: number | null; name: string; debit: number; credit: number }
  >();
  for (const line of lines) {
    if (line.analytical.length > 0) {
      for (const entry of line.analytical) {
        const key = String(entry.costCenterId);
        const target =
          costMap.get(key) ??
          { costCenterId: entry.costCenterId, name: entry.costCenterName, debit: 0, credit: 0 };
        // Split the line proportionally to the analytical percentages.
        target.debit += (line.debit * entry.percentage) / 100;
        target.credit += (line.credit * entry.percentage) / 100;
        costMap.set(key, target);
      }
    } else if (line.costCenterName) {
      const key = line.costCenterName;
      const target =
        costMap.get(key) ?? { costCenterId: null, name: line.costCenterName, debit: 0, credit: 0 };
      target.debit += line.debit;
      target.credit += line.credit;
      costMap.set(key, target);
    }
  }

  const analytical = Array.from(costMap.values())
    .map((entry) => ({
      ...entry,
      debit: round2(entry.debit),
      credit: round2(entry.credit),
      net: round2(entry.debit - entry.credit),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    account: {
      id: account.id,
      code: account.code,
      name: account.name,
      type: account.type,
      isControl: Boolean((account as { isControl?: boolean }).isControl),
      partnerClass: String((account as { partnerClass?: string }).partnerClass ?? ""),
    },
    fromDate,
    toDate,
    openingBalance,
    lines,
    totals,
    closingBalance,
    balanceLabel: closingBalance >= 0 ? "Dr" : "Cr",
    partners,
    analytical,
    filters: { partnerType, partnerName, costCenterId },
  };
}
