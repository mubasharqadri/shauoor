"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import { formatNum } from "@/lib/exports";

const COLORS = ["#065f46", "#d97706", "#0284c7", "#7c3aed", "#be123c", "#0f766e", "#475569"];

export default function AnalyticalDistributionPage() {
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year - 1}-01-01`);
  const [to, setTo] = useState(`${year}-12-31`);

  const { data, isLoading } = useQuery({
    queryKey: ["analytical", from, to],
    queryFn: async () =>
      (await fetch(`/api/accounting/analytical?from=${from}&to=${to}`)).json(),
  });

  const anal = data?.analytical;
  const byCC = (anal?.byCostCenter || []) as Array<{ costCenterId: number; code: string; name: string; amount: number; percentage: number }>;
  const matrix = (anal?.matrix || []) as Array<{ accountCode: string; accountName: string; cells: Record<string, number>; total: number }>;
  const ccs = (anal?.costCenters || []) as Array<{ id: number; code: string; name: string }>;

  const totalAmt = Math.max(1, byCC.reduce((s, c) => s + c.amount, 0));
  const stops = byCC
    .filter((c) => c.amount > 0)
    .reduce<{ pct: number; items: string[] }>(
      (acc, c, i) => {
        const start = acc.pct;
        const end = start + (c.amount / totalAmt) * 100;
        return {
          pct: end,
          items: [
            ...acc.items,
            `${COLORS[i % COLORS.length]} ${start.toFixed(1)}% ${end.toFixed(1)}%`,
          ],
        };
      },
      { pct: 0, items: [] }
    )
    .items.join(", ");

  return (
    <ErpShell
      title="Analytical Distribution"
      subtitle="Where welfare money went across Cost Centers / Programs & Expense Head matrix"
      actions={
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 rounded-lg border px-2 text-xs" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 rounded-lg border px-2 text-xs" />
          <ExportButtons
            title="Analytical Cost Center Breakdown"
            filename="analytical-distribution"
            columns={[
              { key: "code", label: "Code" },
              { key: "name", label: "Cost Center" },
              { key: "amount", label: "Amount (PKR)" },
              { key: "percentage", label: "Share %" },
            ]}
            rows={byCC}
          />
        </div>
      }
    >
      {isLoading ? (
        <div className="p-8 bg-white rounded-2xl border text-center text-sm text-slate-500">Loading analytical breakdown...</div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-4 flex justify-center">
              <div
                className="w-44 h-44 rounded-full relative shadow-inner"
                style={{ background: stops ? `conic-gradient(${stops})` : "#e2e8f0" }}
              >
                <div className="absolute inset-8 rounded-full bg-white flex flex-col items-center justify-center text-center">
                  <div className="text-[11px] text-slate-500">Total Allocated</div>
                  <div className="text-xs font-extrabold text-emerald-900">{formatNum(totalAmt)}</div>
                </div>
              </div>
            </div>
            <div className="md:col-span-8 space-y-3">
              {byCC.map((c, i) => (
                <div key={c.costCenterId} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{c.code} — {c.name}</span>
                    <span className="font-mono">PKR {formatNum(c.amount)} ({c.percentage.toFixed(1)}%)</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${c.percentage}%`, backgroundColor: COLORS[i % COLORS.length] }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b font-bold text-sm">
              Expense Head × Program Matrix
            </div>
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Expense Account</th>
                    {ccs.map((c) => (
                      <th key={c.id} className="px-3 py-2.5 text-right">{c.code}</th>
                    ))}
                    <th className="px-3 py-2.5 text-right">Row Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrix.map((row) => (
                    <tr key={row.accountCode}>
                      <td className="px-3 py-2.5 font-semibold">{row.accountCode} — {row.accountName}</td>
                      {ccs.map((c) => (
                        <td key={c.id} className="px-3 py-2.5 text-right font-mono">
                          {row.cells[String(c.id)] ? formatNum(row.cells[String(c.id)]) : "-"}
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-900">
                        {formatNum(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </ErpShell>
  );
}
