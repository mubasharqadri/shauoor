"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { formatNum } from "@/lib/exports";
import { ShieldCheck, CheckCircle2 } from "lucide-react";
import { readJson } from "@/lib/http";

export default function TransparencyPage() {
  const [year, setYear] = useState("all");
  const { data, isLoading } = useQuery({
    queryKey: ["public-transparency", year],
    queryFn: async () => {
      const res = await fetch(`/api/public/transparency?year=${year}`);
      return readJson(res);
    },
  });

  const ie = data?.incomeAndExpenditure;
  const bs = data?.balanceSheet;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" /> Real-Time Double-Entry Ledger
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 mt-1">
              Financial Transparency
            </h1>
            <p className="text-sm text-slate-600">
              Live Income & Expenditure Account and Balance Sheet computed directly from active accounting vouchers.
            </p>
          </div>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold"
          >
            <option value="all">All Fiscal Periods</option>
            <option value="2026">Year 2026</option>
            <option value="2025">Year 2025</option>
          </select>
        </div>

        {isLoading ? (
          <div className="h-72 bg-white rounded-2xl animate-pulse" />
        ) : (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Income & Expenditure */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-emerald-950 border-b border-slate-100 pb-3">
                Income & Expenditure Account
              </h2>
              <div className="space-y-3 text-xs">
                <div className="font-bold text-emerald-800 uppercase">Income Heads</div>
                {(ie?.income || []).map((item: { code: string; name: string; amount: number }) => (
                  <div key={item.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{item.code} — {item.name}</span>
                    <span className="font-mono font-semibold">{formatNum(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-sm pt-1 text-emerald-900">
                  <span>Total Income</span>
                  <span className="font-mono">{formatNum(ie?.totalIncome)}</span>
                </div>

                <div className="font-bold text-rose-800 uppercase pt-3">Welfare & Operating Expenses</div>
                {(ie?.expenses || []).map((item: { code: string; name: string; amount: number }) => (
                  <div key={item.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{item.code} — {item.name}</span>
                    <span className="font-mono font-semibold">{formatNum(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-sm pt-1 text-rose-900">
                  <span>Total Expenditure</span>
                  <span className="font-mono">{formatNum(ie?.totalExpenses)}</span>
                </div>

                <div className="flex justify-between font-extrabold text-base pt-3 border-t-2 border-slate-200 text-slate-900">
                  <span>Net Surplus / (Deficit)</span>
                  <span className="font-mono">{formatNum(ie?.surplus)}</span>
                </div>
              </div>
            </div>

            {/* Balance Sheet */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-emerald-950">Balance Sheet</h2>
                {bs?.matched && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Balanced
                  </span>
                )}
              </div>
              <div className="space-y-3 text-xs">
                <div className="font-bold text-slate-700 uppercase">Assets</div>
                {(bs?.assets || []).map((item: { code: string; name: string; amount: number }) => (
                  <div key={item.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{item.code} — {item.name}</span>
                    <span className="font-mono font-semibold">{formatNum(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-sm pt-1 text-emerald-900">
                  <span>Total Assets</span>
                  <span className="font-mono">{formatNum(bs?.totalAssets)}</span>
                </div>

                <div className="font-bold text-slate-700 uppercase pt-3">Liabilities & Capital Fund</div>
                {(bs?.liabilities || []).map((item: { code: string; name: string; amount: number }) => (
                  <div key={item.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{item.code} — {item.name}</span>
                    <span className="font-mono font-semibold">{formatNum(item.amount)}</span>
                  </div>
                ))}
                {(bs?.equity || []).map((item: { code: string; name: string; amount: number }) => (
                  <div key={item.code} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{item.code} — {item.name}</span>
                    <span className="font-mono font-semibold">{formatNum(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span>Accumulated Surplus</span>
                  <span className="font-mono font-semibold">{formatNum(bs?.accumulatedSurplus)}</span>
                </div>

                <div className="flex justify-between font-extrabold text-base pt-3 border-t-2 border-slate-200 text-slate-900">
                  <span>Total Liabilities & Funds</span>
                  <span className="font-mono">{formatNum(bs?.totalLiabilitiesAndEquity)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
