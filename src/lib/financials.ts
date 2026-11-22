import { db } from "@/db";
import {
  accounts,
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  costCenters,
} from "@/db/schema";
import { eq, asc } from "drizzle-orm";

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

export async function computeFinancials(
  fromDate?: string,
  toDate?: string
): Promise<FinancialStatementsResult> {
  const from = fromDate || "2000-01-01";
  const to = toDate || "2099-12-31";

  const allAccounts = await db.select().from(accounts).orderBy(asc(accounts.code));
  const allCostCenters = await db
    .select()
    .from(costCenters)
    .orderBy(asc(costCenters.code));

  const lineRows = await db
    .select({
      lineId: voucherLines.id,
      accountId: voucherLines.accountId,
      debit: voucherLines.debit,
      credit: voucherLines.credit,
      costCenterId: voucherLines.costCenterId,
      voucherDate: vouchers.voucherDate,
      voucherType: vouchers.voucherType,
      status: vouchers.status,
    })
    .from(voucherLines)
    .innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id));

  const activeLines = lineRows.filter((l) => l.status !== "cancelled");

  const analRows = await db.select().from(voucherAnalyticalLines);
  const analByLine = new Map<number, typeof analRows>();
  for (const a of analRows) {
    const arr = analByLine.get(a.voucherLineId) || [];
    arr.push(a);
    analByLine.set(a.voucherLineId, arr);
  }

  const accMap = new Map<number, AccountBalanceRow>();
  for (const a of allAccounts) {
    const ob = Number(a.openingBalance || 0);
    const isDebitNature = a.type === "Asset" || a.type === "Expense";
    const openDr = isDebitNature ? (ob >= 0 ? ob : 0) : ob < 0 ? Math.abs(ob) : 0;
    const openCr = !isDebitNature ? (ob >= 0 ? ob : 0) : ob < 0 ? Math.abs(ob) : 0;
    accMap.set(a.id, {
      accountId: a.id,
      code: a.code,
      name: a.name,
      type: a.type,
      isControl: a.isControl,
      partnerClass: a.partnerClass || "",
      openingDebit: openDr,
      openingCredit: openCr,
      periodDebit: 0,
      periodCredit: 0,
      closingDebit: openDr,
      closingCredit: openCr,
      netClosing: ob,
    });
  }

  for (const line of activeLines) {
    const row = accMap.get(line.accountId);
    if (!row) continue;
    const d = Number(line.debit || 0);
    const c = Number(line.credit || 0);

    if (line.voucherDate < from) {
      row.openingDebit += d;
      row.openingCredit += c;
    } else if (line.voucherDate <= to) {
      row.periodDebit += d;
      row.periodCredit += c;
    }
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
    const netOpen = row.openingDebit - row.openingCredit;
    row.openingDebit = netOpen > 0 ? netOpen : 0;
    row.openingCredit = netOpen < 0 ? Math.abs(netOpen) : 0;

    const netClose =
      row.openingDebit - row.openingCredit + row.periodDebit - row.periodCredit;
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

  // Income & Expenditure (period-filtered for Income & Expense)
  const incomeItems: Array<{ code: string; name: string; amount: number }> = [];
  const expenseItems: Array<{ code: string; name: string; amount: number }> = [];
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const r of tbRows) {
    if (r.type === "Income") {
      const amt = r.periodCredit - r.periodDebit + (r.openingCredit - r.openingDebit);
      if (Math.abs(amt) > 0.001) {
        incomeItems.push({ code: r.code, name: r.name, amount: amt });
        totalIncome += amt;
      }
    } else if (r.type === "Expense") {
      const amt = r.periodDebit - r.periodCredit + (r.openingDebit - r.openingCredit);
      if (Math.abs(amt) > 0.001) {
        expenseItems.push({ code: r.code, name: r.name, amount: amt });
        totalExpenses += amt;
      }
    }
  }
  const surplus = totalIncome - totalExpenses;

  // Balance Sheet
  const assets: Array<{ code: string; name: string; amount: number }> = [];
  const liabilities: Array<{ code: string; name: string; amount: number }> = [];
  const equity: Array<{ code: string; name: string; amount: number }> = [];
  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquity = 0;

  for (const r of tbRows) {
    if (r.type === "Asset") {
      const amt = r.closingDebit - r.closingCredit;
      if (Math.abs(amt) > 0.001) {
        assets.push({ code: r.code, name: r.name, amount: amt });
        totalAssets += amt;
      }
    } else if (r.type === "Liability") {
      const amt = r.closingCredit - r.closingDebit;
      if (Math.abs(amt) > 0.001) {
        liabilities.push({ code: r.code, name: r.name, amount: amt });
        totalLiabilities += amt;
      }
    } else if (r.type === "Equity") {
      const amt = r.closingCredit - r.closingDebit;
      if (Math.abs(amt) > 0.001) {
        equity.push({ code: r.code, name: r.name, amount: amt });
        totalEquity += amt;
      }
    }
  }

  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity + surplus;

  // Cash Flow (accounts starting with 10xx Cash & Bank)
  const cashAccounts = tbRows.filter(
    (r) =>
      r.type === "Asset" &&
      (r.code.startsWith("10") ||
        r.name.toLowerCase().includes("cash") ||
        r.name.toLowerCase().includes("bank"))
  );
  const cashAccountIds = new Set(cashAccounts.map((c) => c.accountId));
  const openingCash = cashAccounts.reduce(
    (s, c) => s + (c.openingDebit - c.openingCredit),
    0
  );
  const closingCash = cashAccounts.reduce(
    (s, c) => s + (c.closingDebit - c.closingCredit),
    0
  );

  let operatingInflows = 0;
  let operatingOutflows = 0;
  for (const line of activeLines) {
    if (line.voucherDate < from || line.voucherDate > to) continue;
    if (!cashAccountIds.has(line.accountId)) continue;
    if (line.voucherType === "CV") continue; // contra transfers don't change total cash
    operatingInflows += Number(line.debit || 0);
    operatingOutflows += Number(line.credit || 0);
  }
  const netOperating = operatingInflows - operatingOutflows;
  const investingNet = 0;
  const financingNet = 0;

  // Statement of Changes in Financial Position
  const changesInPosition = tbRows.map((r) => {
    const isDebitNature = r.type === "Asset" || r.type === "Expense";
    const open = isDebitNature
      ? r.openingDebit - r.openingCredit
      : r.openingCredit - r.openingDebit;
    const close = isDebitNature
      ? r.closingDebit - r.closingCredit
      : r.closingCredit - r.closingDebit;
    return {
      code: r.code,
      name: r.name,
      type: r.type,
      opening: open,
      closing: close,
      change: close - open,
    };
  });

  // Analytical Distribution (Expense heads across Cost Centers)
  const ccTotals = new Map<number, number>();
  const matrixMap = new Map<
    number,
    { accountCode: string; accountName: string; cells: Record<string, number>; total: number }
  >();

  for (const line of activeLines) {
    if (line.voucherDate < from || line.voucherDate > to) continue;
    const acc = accMap.get(line.accountId);
    if (!acc || acc.type !== "Expense") continue;
    const lineAmt = Number(line.debit || 0) - Number(line.credit || 0);
    if (lineAmt <= 0) continue;

    const anals = analByLine.get(line.lineId);
    if (!matrixMap.has(acc.accountId)) {
      matrixMap.set(acc.accountId, {
        accountCode: acc.code,
        accountName: acc.name,
        cells: {},
        total: 0,
      });
    }
    const mRow = matrixMap.get(acc.accountId)!;

    if (anals && anals.length > 0) {
      for (const a of anals) {
        const amt = (lineAmt * Number(a.percentage)) / 100;
        ccTotals.set(a.costCenterId, (ccTotals.get(a.costCenterId) || 0) + amt);
        const ccKey = String(a.costCenterId);
        mRow.cells[ccKey] = (mRow.cells[ccKey] || 0) + amt;
        mRow.total += amt;
      }
    } else if (line.costCenterId) {
      ccTotals.set(line.costCenterId, (ccTotals.get(line.costCenterId) || 0) + lineAmt);
      const ccKey = String(line.costCenterId);
      mRow.cells[ccKey] = (mRow.cells[ccKey] || 0) + lineAmt;
      mRow.total += lineAmt;
    }
  }

  const grandAnalTotal = Array.from(ccTotals.values()).reduce((a, b) => a + b, 0);
  const byCostCenter = allCostCenters.map((cc) => {
    const amt = ccTotals.get(cc.id) || 0;
    return {
      costCenterId: cc.id,
      code: cc.code,
      name: cc.name,
      amount: amt,
      percentage: grandAnalTotal > 0 ? (amt / grandAnalTotal) * 100 : 0,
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
      investingNet,
      financingNet,
      netChange: closingCash - openingCash,
      closingCash,
    },
    changesInPosition,
    analytical: {
      byCostCenter,
      matrix: Array.from(matrixMap.values()),
      costCenters: allCostCenters.map((c) => ({ id: c.id, code: c.code, name: c.name })),
    },
  };
}
