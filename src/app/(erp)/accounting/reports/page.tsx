"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import { formatNum } from "@/lib/exports";
import { CheckCircle2 } from "lucide-react";

const TABS = [
  { key: "tb", label: "1. Trial Balance" },
  { key: "ie", label: "2. Income & Expenditure" },
  { key: "bs", label: "3. Balance Sheet" },
  { key: "cf", label: "4. Cash Flow" },
  { key: "scfp", label: "5. Changes in Financial Position" },
] as const;

export default function FinancialStatementsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("tb");
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year - 1}-01-01`);
  const [to, setTo] = useState(`${year}-12-31`);

  const { data, isLoading } = useQuery({
    queryKey: ["financial-statements", from, to],
    queryFn: async () =>
      (await fetch(`/api/accounting/reports?from=${from}&to=${to}`)).json(),
  });

  const tb = data?.trialBalance;
  const ie = data?.incomeAndExpenditure;
  const bs = data?.balanceSheet;
  const cf = data?.cashFlow;
  const scfp = data?.changesInPosition || [];

  return (
    <ErpShell
      title="Financial Statements"
      subtitle="All 5 double-entry audited statements excluding cancelled vouchers"
      actions={
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 rounded-lg border px-2 text-xs" />
          <span className="text-xs text-slate-500">→</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 rounded-lg border px-2 text-xs" />
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 bg-white border border-slate-200 rounded-xl p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  tab === t.key ? "bg-emerald-800 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tb && (
            <ExportButtons
              title="Trial Balance"
              filename="financial-statements"
              columns={[
                { key: "code", label: "Code" },
                { key: "name", label: "Account" },
                { key: "type", label: "Type" },
                { key: "openingDebit", label: "Open Dr" },
                { key: "openingCredit", label: "Open Cr" },
                { key: "periodDebit", label: "Period Dr" },
                { key: "periodCredit", label: "Period Cr" },
                { key: "closingDebit", label: "Close Dr" },
                { key: "closingCredit", label: "Close Cr" },
              ]}
              rows={tb.rows}
            />
          )}
        </div>

        {isLoading ? (
          <div className="p-10 bg-white rounded-2xl border text-center text-sm text-slate-500">
            Computing general ledger statements...
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            {tab === "tb" && tb && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="font-bold text-slate-900">Trial Balance ({from} to {to})</h2>
                  {tb.balanced && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified Balanced
                    </span>
                  )}
                </div>
                <div className="overflow-x-auto sticky-hscroll">
                  <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead className="bg-slate-50 border-b text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Code</th>
                        <th className="px-3 py-2">Account</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2 text-right">Open Dr</th>
                        <th className="px-3 py-2 text-right">Open Cr</th>
                        <th className="px-3 py-2 text-right">Period Dr</th>
                        <th className="px-3 py-2 text-right">Period Cr</th>
                        <th className="px-3 py-2 text-right">Close Dr</th>
                        <th className="px-3 py-2 text-right">Close Cr</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tb.rows.map((r: Record<string, unknown>) => (
                        <tr key={String(r.accountId)}>
                          <td className="px-3 py-2 font-mono font-bold">{String(r.code)}</td>
                          <td className="px-3 py-2">{String(r.name)}</td>
                          <td className="px-3 py-2">{String(r.type)}</td>
                          <td className="px-3 py-2 text-right font-mono">{formatNum(Number(r.openingDebit))}</td>
                          <td className="px-3 py-2 text-right font-mono">{formatNum(Number(r.openingCredit))}</td>
                          <td className="px-3 py-2 text-right font-mono">{formatNum(Number(r.periodDebit))}</td>
                          <td className="px-3 py-2 text-right font-mono">{formatNum(Number(r.periodCredit))}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">{formatNum(Number(r.closingDebit))}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">{formatNum(Number(r.closingCredit))}</td>
                        </tr>
                      ))}
                      <tr className="bg-emerald-50 font-bold">
                        <td colSpan={3} className="px-3 py-2.5 text-right">TOTALS</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(tb.totals.openingDebit)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(tb.totals.openingCredit)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(tb.totals.periodDebit)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(tb.totals.periodCredit)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(tb.totals.closingDebit)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatNum(tb.totals.closingCredit)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "ie" && ie && (
              <div className="max-w-2xl space-y-4 text-xs">
                <h2 className="text-base font-bold text-slate-900">Income & Expenditure Account</h2>
                <div className="space-y-1.5">
                  <div className="font-bold text-emerald-800 uppercase">Income</div>
                  {ie.income.map((i: { code: string; name: string; amount: number }) => (
                    <div key={i.code} className="flex justify-between py-1 border-b border-slate-50">
                      <span>{i.code} — {i.name}</span>
                      <span className="font-mono font-semibold">{formatNum(i.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-sm pt-1">
                    <span>Total Income</span>
                    <span className="font-mono">{formatNum(ie.totalIncome)}</span>
                  </div>
                </div>
                <div className="space-y-1.5 pt-2">
                  <div className="font-bold text-rose-800 uppercase">Expenditure</div>
                  {ie.expenses.map((i: { code: string; name: string; amount: number }) => (
                    <div key={i.code} className="flex justify-between py-1 border-b border-slate-50">
                      <span>{i.code} — {i.name}</span>
                      <span className="font-mono font-semibold">{formatNum(i.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-sm pt-1">
                    <span>Total Expenditure</span>
                    <span className="font-mono">{formatNum(ie.totalExpenses)}</span>
                  </div>
                </div>
                <div className="flex justify-between font-extrabold text-base pt-3 border-t-2 border-slate-200 text-emerald-950">
                  <span>Surplus / (Deficit)</span>
                  <span className="font-mono">{formatNum(ie.surplus)}</span>
                </div>
              </div>
            )}

            {tab === "bs" && bs && (
              <div className="max-w-2xl space-y-4 text-xs">
                <div className="flex justify-between items-center">
                  <h2 className="text-base font-bold text-slate-900">Balance Sheet</h2>
                  {bs.matched && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Assets = Liabilities + Equity
                    </span>
                  )}
                </div>
                <div className="font-bold text-slate-700 uppercase">Assets</div>
                {bs.assets.map((a: { code: string; name: string; amount: number }) => (
                  <div key={a.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{a.code} — {a.name}</span>
                    <span className="font-mono">{formatNum(a.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-sm text-emerald-900">
                  <span>Total Assets</span>
                  <span className="font-mono">{formatNum(bs.totalAssets)}</span>
                </div>
                <div className="font-bold text-slate-700 uppercase pt-3">Liabilities & Equity</div>
                {bs.liabilities.map((a: { code: string; name: string; amount: number }) => (
                  <div key={a.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{a.code} — {a.name}</span>
                    <span className="font-mono">{formatNum(a.amount)}</span>
                  </div>
                ))}
                {bs.equity.map((a: { code: string; name: string; amount: number }) => (
                  <div key={a.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{a.code} — {a.name}</span>
                    <span className="font-mono">{formatNum(a.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Accumulated Surplus / (Deficit)</span>
                  <span className="font-mono">{formatNum(bs.accumulatedSurplus)}</span>
                </div>
                <div className="flex justify-between font-extrabold text-sm pt-2 border-t-2 border-slate-200">
                  <span>Total Liabilities & Funds</span>
                  <span className="font-mono">{formatNum(bs.totalLiabilitiesAndEquity)}</span>
                </div>
              </div>
            )}

            {tab === "cf" && cf && (
              <div className="max-w-xl space-y-3 text-xs">
                <h2 className="text-base font-bold text-slate-900">Cash Flow Statement</h2>
                <div className="flex justify-between py-1.5 border-b"><span>Opening Cash & Bank Balances</span><span className="font-mono font-bold">{formatNum(cf.openingCash)}</span></div>
                <div className="flex justify-between py-1.5 border-b"><span>Operating Cash Inflows (Receipts)</span><span className="font-mono text-emerald-800">+{formatNum(cf.operatingInflows)}</span></div>
                <div className="flex justify-between py-1.5 border-b"><span>Operating Cash Outflows (Disbursements & Payroll)</span><span className="font-mono text-rose-700">-{formatNum(cf.operatingOutflows)}</span></div>
                <div className="flex justify-between py-1.5 border-b font-semibold"><span>Net Cash From Operating Activities</span><span className="font-mono">{formatNum(cf.netOperating)}</span></div>
                <div className="flex justify-between py-1.5 border-b"><span>Investing Activities Net</span><span className="font-mono">{formatNum(cf.investingNet)}</span></div>
                <div className="flex justify-between py-1.5 border-b"><span>Financing Activities Net</span><span className="font-mono">{formatNum(cf.financingNet)}</span></div>
                <div className="flex justify-between py-2.5 border-t-2 border-slate-200 font-extrabold text-sm text-emerald-950">
                  <span>Closing Cash & Bank Balances</span>
                  <span className="font-mono">{formatNum(cf.closingCash)}</span>
                </div>
              </div>
            )}

            {tab === "scfp" && (
              <div className="overflow-x-auto">
                <h2 className="text-base font-bold text-slate-900 mb-3">Statement of Changes in Financial Position</h2>
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Account</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2 text-right">Opening</th>
                      <th className="px-3 py-2 text-right">Closing</th>
                      <th className="px-3 py-2 text-right">Net Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scfp.map((r: { code: string; name: string; type: string; opening: number; closing: number; change: number }) => (
                      <tr key={r.code}>
                        <td className="px-3 py-2 font-mono">{r.code}</td>
                        <td className="px-3 py-2 font-semibold">{r.name}</td>
                        <td className="px-3 py-2">{r.type}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(r.opening)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(r.closing)}</td>
                        <td className={`px-3 py-2 text-right font-mono font-bold ${r.change >= 0 ? "text-emerald-800" : "text-rose-700"}`}>
                          {formatNum(r.change)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </ErpShell>
  );
}
