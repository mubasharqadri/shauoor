import { db } from "@/db";
import {
  accounts,
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  costCenters,
} from "@/db/schema";
import { and, asc, eq, gte, lte, ne, sql } from "drizzle-orm";
import { todayIso } from "./list-query";

export interface AccountBalanceRow {
  accountId: number;
  code: string;
  name: string;
  type: string; // Asset | Liability | Income | Expense | Equity
  isControl: boolean;
  partnerClass: string;
  openingDebit: number;
  openingCredit: number;
  periodDebit: number;
  periodCredit: number;
  closingDebit: number;
  closingCredit: number;
  netClosing: number; // Debit-positive for Asset/Expense; Credit-positive for Liability/Income/Equity
}

export interface FinancialStatementsResult {
  fromDate: string;
  toDate: string;
  trialBalance: {
    rows: AccountBalanceRow[];
    totals: {
      openingDebit: number;
      openingCredit: number;
      periodDebit: number;
      periodCredit: number;
      closingDebit: number;
      closingCredit: number;
    };
    balanced: boolean;
  };
  incomeAndExpenditure: {
    income: Array<{ code: string; name: string; amount: number }>;
    expenses: Array<{ code: string; name: string; amount: number }>;
    totalIncome: number;
    totalExpenses: number;
    surplus: number;
  };
  balanceSheet: {
    assets: Array<{ code: string; name: string; amount: number }>;
    liabilities: Array<{ code: string; name: string; amount: number }>;
    equity: Array<{ code: string; name: string; amount: number }>;
    accumulatedSurplus: number;
    totalAssets: number;
    totalLiabilitiesAndEquity: number;
    matched: boolean;
  };
  cashFlow: {
    openingCash: number;
    operatingInflows: number;
    operatingOutflows: number;
    netOperating: number;
    investingNet: number;
    financingNet: number;
    netChange: number;
    closingCash: number;
  };
  changesInPosition: Array<{
    code: string;
    name: string;
    type: string;
    opening: number;
    closing: number;
    change: number;
  }>;
  analytical: {
    byCostCenter: Array<{
      costCenterId: number;
      code: string;
      name: string;
      amount: number;
      percentage: number;
    }>;
    matrix: Array<{
      accountCode: string;
      accountName: string;
      cells: Record<string, number>;
      total: number;
    }>;
    costCenters: Array<{ id: number; code: string; name: string }>;
  };
}

/** Rounds to 2 decimals, avoiding floating-point noise in report totals. */
function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Validates a `YYYY-MM-DD` query parameter, falling back to the default. */
function normalizeDate(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
}

type Movement = { debit: number; credit: number };

/**
 * Computes the full financial statement pack.
 *
 * All aggregation (opening balances, period movements, cost-centre splits and
 * cash movements) happens inside PostgreSQL, so report time depends on the
 * number of accounts rather than the number of voucher lines.
 */
export async function computeFinancials(
  fromDate?: string,
  toDate?: string
): Promise<FinancialStatementsResult> {
  const from = normalizeDate(fromDate, "2000-01-01");
  const to = normalizeDate(toDate, todayIso());

  const [allAccounts, allCostCenters] = await Promise.all([
    db.select().from(accounts).orderBy(asc(accounts.code)),
    db.select().from(costCenters).orderBy(asc(costCenters.code)),
  ]);

  const openingRows = await db
    .select({
      accountId: voucherLines.accountId,
      debit: sql<string>`coalesce(sum(${voucherLines.debit}), 0)`,
      credit: sql<string>`coalesce(sum(${voucherLines.credit}), 0)`,
    })
    .from(voucherLines)
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
    .where(and(ne(vouchers.status, "cancelled"), sql`${vouchers.voucherDate} < ${from}`))
    .groupBy(voucherLines.accountId);

  const periodRows = await db
    .select({
      accountId: voucherLines.accountId,
      debit: sql<string>`coalesce(sum(${voucherLines.debit}), 0)`,
      credit: sql<string>`coalesce(sum(${voucherLines.credit}), 0)`,
    })
    .from(voucherLines)
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
    .where(
      and(
        ne(vouchers.status, "cancelled"),
        gte(vouchers.voucherDate, from),
        lte(vouchers.voucherDate, to)
      )
    )
    .groupBy(voucherLines.accountId);

  const cashRows = await db
    .select({
      accountId: voucherLines.accountId,
      debit: sql<string>`coalesce(sum(${voucherLines.debit}), 0)`,
      credit: sql<string>`coalesce(sum(${voucherLines.credit}), 0)`,
    })
    .from(voucherLines)
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
    .where(
      and(
        ne(vouchers.status, "cancelled"),
        ne(vouchers.voucherType, "CV"),
        gte(vouchers.voucherDate, from),
        lte(vouchers.voucherDate, to)
      )
    )
    .groupBy(voucherLines.accountId);

  // Analytical split: only expense movements in the period, grouped by
  // account and cost centre inside the database.
  const analyticalRows = await db
    .select({
      accountId: voucherLines.accountId,
      costCenterId: voucherAnalyticalLines.costCenterId,
      amount: sql<string>`coalesce(sum(${voucherAnalyticalLines.amount}), 0)`,
    })
    .from(voucherAnalyticalLines)
    .innerJoin(voucherLines, eq(voucherAnalyticalLines.voucherLineId, voucherLines.id))
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id))
    .where(
      and(
        ne(vouchers.status, "cancelled"),
        gte(vouchers.voucherDate, from),
        lte(vouchers.voucherDate, to)
      )
    )
    .groupBy(voucherLines.accountId, voucherAnalyticalLines.costCenterId);

  const toMap = (rows: Array<{ accountId: number; debit: string; credit: string }>) =>
    new Map<number, Movement>(
      rows.map((row) => [
        row.accountId,
        { debit: num(row.debit), credit: num(row.credit) },
      ])
    );

  const openingMap = toMap(openingRows);
  const periodMap = toMap(periodRows);
  const cashMap = toMap(cashRows);

  const accMap = new Map<number, AccountBalanceRow>();
  for (const account of allAccounts) {
    const opening = num(account.openingBalance);
    const isDebitNature = account.type === "Asset" || account.type === "Expense";
    const openDr = isDebitNature ? (opening >= 0 ? opening : 0) : opening < 0 ? Math.abs(opening) : 0;
    const openCr = !isDebitNature ? (opening >= 0 ? opening : 0) : opening < 0 ? Math.abs(opening) : 0;

    accMap.set(account.id, {
      accountId: account.id,
      code: account.code,
      name: account.name,
      type: account.type,
      isControl: account.isControl,
      partnerClass: account.partnerClass || "",
      openingDebit: openDr,
      openingCredit: openCr,
      periodDebit: 0,
      periodCredit: 0,
      closingDebit: openDr,
      closingCredit: openCr,
      netClosing: opening,
    });
  }

  for (const [accountId, movement] of openingMap) {
    const row = accMap.get(accountId);
    if (!row) continue;
    row.openingDebit += movement.debit;
    row.openingCredit += movement.credit;
  }

  for (const [accountId, movement] of periodMap) {
    const row = accMap.get(accountId);
    if (!row) continue;
    row.periodDebit += movement.debit;
    row.periodCredit += movement.credit;
  }

  const tbRows: AccountBalanceRow[] = [];
  const totals = {
    openingDebit: 0,
    openingCredit: 0,
    periodDebit: 0,
    periodCredit: 0,
    closingDebit: 0,
    closingCredit: 0,
  };

  for (const row of accMap.values()) {
    // Present opening and closing balances net, as is conventional for a trial balance.
    const netOpen = row.openingDebit - row.openingCredit;
    row.openingDebit = netOpen > 0 ? netOpen : 0;
    row.openingCredit = netOpen < 0 ? Math.abs(netOpen) : 0;

    const netClose = netOpen + row.periodDebit - row.periodCredit;
    row.closingDebit = netClose > 0 ? netClose : 0;
    row.closingCredit = netClose < 0 ? Math.abs(netClose) : 0;

    const isDebitNature = row.type === "Asset" || row.type === "Expense";
    row.netClosing = isDebitNature ? netClose : -netClose;

    totals.openingDebit += row.openingDebit;
    totals.openingCredit += row.openingCredit;
    totals.periodDebit += row.periodDebit;
    totals.periodCredit += row.periodCredit;
    totals.closingDebit += row.closingDebit;
    totals.closingCredit += row.closingCredit;

    tbRows.push(row);
  }

  for (const key of Object.keys(totals) as Array<keyof typeof totals>) {
    totals[key] = round2(totals[key]);
  }

  // Income & Expenditure
  const incomeItems: Array<{ code: string; name: string; amount: number }> = [];
  const expenseItems: Array<{ code: string; name: string; amount: number }> = [];
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const row of tbRows) {
    if (row.type === "Income") {
      const amount = round2(
        row.periodCredit - row.periodDebit + (row.openingCredit - row.openingDebit)
      );
      if (Math.abs(amount) > 0.001) {
        incomeItems.push({ code: row.code, name: row.name, amount });
        totalIncome += amount;
      }
    } else if (row.type === "Expense") {
      const amount = round2(
        row.periodDebit - row.periodCredit + (row.openingDebit - row.openingCredit)
      );
      if (Math.abs(amount) > 0.001) {
        expenseItems.push({ code: row.code, name: row.name, amount });
        totalExpenses += amount;
      }
    }
  }
  totalIncome = round2(totalIncome);
  totalExpenses = round2(totalExpenses);
  const surplus = round2(totalIncome - totalExpenses);

  // Balance Sheet
  const assets: Array<{ code: string; name: string; amount: number }> = [];
  const liabilities: Array<{ code: string; name: string; amount: number }> = [];
  const equity: Array<{ code: string; name: string; amount: number }> = [];
  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquity = 0;

  for (const row of tbRows) {
    if (row.type === "Asset") {
      const amount = round2(row.closingDebit - row.closingCredit);
      if (Math.abs(amount) > 0.001) {
        assets.push({ code: row.code, name: row.name, amount });
        totalAssets += amount;
      }
    } else if (row.type === "Liability") {
      const amount = round2(row.closingCredit - row.closingDebit);
      if (Math.abs(amount) > 0.001) {
        liabilities.push({ code: row.code, name: row.name, amount });
        totalLiabilities += amount;
      }
    } else if (row.type === "Equity") {
      const amount = round2(row.closingCredit - row.closingDebit);
      if (Math.abs(amount) > 0.001) {
        equity.push({ code: row.code, name: row.name, amount });
        totalEquity += amount;
      }
    }
  }

  totalAssets = round2(totalAssets);
  totalLiabilities = round2(totalLiabilities);
  totalEquity = round2(totalEquity);
  const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquity + surplus);

  // Cash Flow — cash/bank accounts are assets coded 10xx or named Cash/Bank.
  const cashAccounts = tbRows.filter(
    (row) =>
      row.type === "Asset" &&
      (row.code.startsWith("10") ||
        row.name.toLowerCase().includes("cash") ||
        row.name.toLowerCase().includes("bank"))
  );
  const cashAccountIds = new Set(cashAccounts.map((row) => row.accountId));

  const openingCash = round2(
    cashAccounts.reduce((sum, row) => sum + (row.openingDebit - row.openingCredit), 0)
  );
  const closingCash = round2(
    cashAccounts.reduce((sum, row) => sum + (row.closingDebit - row.closingCredit), 0)
  );

  let operatingInflows = 0;
  let operatingOutflows = 0;
  for (const [accountId, movement] of cashMap) {
    if (!cashAccountIds.has(accountId)) continue;
    operatingInflows += movement.debit;
    operatingOutflows += movement.credit;
  }
  operatingInflows = round2(operatingInflows);
  operatingOutflows = round2(operatingOutflows);
  const netOperating = round2(operatingInflows - operatingOutflows);

  // Statement of Changes in Financial Position
  const changesInPosition = tbRows.map((row) => {
    const isDebitNature = row.type === "Asset" || row.type === "Expense";
    const opening = isDebitNature
      ? row.openingDebit - row.openingCredit
      : row.openingCredit - row.openingDebit;
    const closing = isDebitNature
      ? row.closingDebit - row.closingCredit
      : row.closingCredit - row.closingDebit;
    return {
      code: row.code,
      name: row.name,
      type: row.type,
      opening: round2(opening),
      closing: round2(closing),
      change: round2(closing - opening),
    };
  });

  // Analytical distribution of expenses across cost centres
  const ccTotals = new Map<number, number>();
  const matrixMap = new Map<
    number,
    { accountCode: string; accountName: string; cells: Record<string, number>; total: number }
  >();

  for (const row of analyticalRows) {
    const account = accMap.get(row.accountId);
    if (!account || account.type !== "Expense") continue;
    const amount = num(row.amount);
    if (Math.abs(amount) < 0.001) continue;

    ccTotals.set(
      row.costCenterId,
      (ccTotals.get(row.costCenterId) ?? 0) + amount
    );

    if (!matrixMap.has(account.accountId)) {
      matrixMap.set(account.accountId, {
        accountCode: account.code,
        accountName: account.name,
        cells: {},
        total: 0,
      });
    }
    const matrixRow = matrixMap.get(account.accountId)!;
    const key = String(row.costCenterId);
    matrixRow.cells[key] = round2((matrixRow.cells[key] ?? 0) + amount);
    matrixRow.total = round2(matrixRow.total + amount);
  }

  const grandAnalTotal = [...ccTotals.values()].reduce((sum, value) => sum + value, 0);
  const byCostCenter = allCostCenters.map((costCenter) => {
    const amount = round2(ccTotals.get(costCenter.id) ?? 0);
    return {
      costCenterId: costCenter.id,
      code: costCenter.code,
      name: costCenter.name,
      amount,
      percentage: grandAnalTotal > 0 ? round2((amount / grandAnalTotal) * 100) : 0,
    };
  });

  return {
    fromDate: from,
    toDate: to,
    trialBalance: {
      rows: tbRows,
      totals,
      balanced:
        Math.abs(totals.closingDebit - totals.closingCredit) < 0.05 &&
        Math.abs(totals.periodDebit - totals.periodCredit) < 0.05,
    },
    incomeAndExpenditure: {
      income: incomeItems,
      expenses: expenseItems,
      totalIncome,
      totalExpenses,
      surplus,
    },
    balanceSheet: {
      assets,
      liabilities,
      equity,
      accumulatedSurplus: surplus,
      totalAssets,
      totalLiabilitiesAndEquity,
      matched: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.05,
    },
    cashFlow: {
      openingCash,
      operatingInflows,
      operatingOutflows,
      netOperating,
      investingNet: 0,
      financingNet: 0,
      netChange: round2(closingCash - openingCash),
      closingCash,
    },
    changesInPosition,
    analytical: {
      byCostCenter,
      matrix: [...matrixMap.values()],
      costCenters: allCostCenters.map((costCenter) => ({
        id: costCenter.id,
        code: costCenter.code,
        name: costCenter.name,
      })),
    },
  };
}
