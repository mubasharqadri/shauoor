"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { formatPKR, formatNum } from "@/lib/exports";
import {
  Wallet,
  HandCoins,
  HeartHandshake,
  Users,
  Briefcase,
  Megaphone,
  UserPlus,
  FileSpreadsheet,
} from "lucide-react";
import { readJson } from "@/lib/http";

interface DashboardData {
  stats: {
    totalCollected: number;
    totalDisbursed: number;
    donorsCount: number;
    doneesCount: number;
    employeesCount: number;
    activeCampaigns: number;
    openLeads: number;
    voucherCount: number;
  };
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    collected: number;
    disbursed: number;
  }>;
  fundBreakdown: Array<{
    name: string;
    amount: number;
    percentage: number;
  }>;
  recentReceipts: Array<{
    id: number;
    receiptNo: string;
    receiptDate: string;
    donorName: string;
    voucherNo: string;
    totalAmount: string;
  }>;
  recentDisbursements: Array<{
    id: number;
    batchNo: string;
    title: string;
    batchDate: string;
    status: string;
    totalAmount: string;
  }>;
  topDonors: Array<{
    id: number;
    name: string;
    total: number;
    count: number;
  }>;
}

const PIE_COLORS = ["#065f46", "#d97706", "#0284c7", "#7c3aed", "#be123c", "#0f766e", "#475569"];

export default function ErpDashboardPage() {
  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ["erp-dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard");
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Access denied");
      return json;
    },
  });

  if (isLoading) {
    return (
      <ErpShell title="ERP Dashboard" subtitle="Loading analytics...">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-24 bg-white rounded-2xl animate-pulse border border-slate-200" />
          ))}
        </div>
      </ErpShell>
    );
  }

  if (error || !data) {
    return (
      <ErpShell title="ERP Dashboard">
        <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center text-sm text-rose-700">
          {(error as Error)?.message || "Could not load dashboard."}
        </div>
      </ErpShell>
    );
  }

  const { stats, monthlySeries, fundBreakdown, recentReceipts, recentDisbursements, topDonors } = data;
  const maxMonthVal = Math.max(
    1,
    ...monthlySeries.map((m) => Math.max(m.collected, m.disbursed))
  );

  // Build SVG conic pie segments purely via reduce
  const totalFundAmt = Math.max(1, fundBreakdown.reduce((s, f) => s + f.amount, 0));
  const gradientStops = fundBreakdown
    .reduce<{ pct: number; stops: string[] }>(
      (acc, f, idx) => {
        const start = acc.pct;
        const end = start + (f.amount / totalFundAmt) * 100;
        return {
          pct: end,
          stops: [
            ...acc.stops,
            `${PIE_COLORS[idx % PIE_COLORS.length]} ${start.toFixed(1)}% ${end.toFixed(1)}%`,
          ],
        };
      },
      { pct: 0, stops: [] }
    )
    .stops.join(", ");

  const cards = [
    { label: "Total Collected", val: formatPKR(stats.totalCollected), icon: Wallet, color: "text-emerald-800 bg-emerald-50" },
    { label: "Total Disbursed", val: formatPKR(stats.totalDisbursed), icon: HandCoins, color: "text-amber-800 bg-amber-50" },
    { label: "Registered Donors", val: stats.donorsCount, icon: HeartHandshake, color: "text-emerald-800 bg-emerald-50" },
    { label: "Active Donees", val: stats.doneesCount, icon: Users, color: "text-sky-800 bg-sky-50" },
    { label: "Employees", val: stats.employeesCount, icon: Briefcase, color: "text-indigo-800 bg-indigo-50" },
    { label: "Active Campaigns", val: stats.activeCampaigns, icon: Megaphone, color: "text-emerald-800 bg-emerald-50" },
    { label: "Open CRM Leads", val: stats.openLeads, icon: UserPlus, color: "text-amber-800 bg-amber-50" },
    { label: "Posted Vouchers", val: stats.voucherCount, icon: FileSpreadsheet, color: "text-slate-800 bg-slate-100" },
  ];

  return (
    <ErpShell
      title="ERP Dashboard"
      subtitle="Live NGO Financial, Donations, CRM, HRM & Field Operations Overview"
    >
      <div className="space-y-6">
        {/* 8 Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500 truncate">{c.label}</div>
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 truncate">
                    {c.val}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${c.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Charts Row */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* 6-Month Collection vs Disbursement Chart */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">6-Month Collection vs Disbursement</h2>
                <p className="text-xs text-slate-500">Monthly receipt inflows & paid batch outflows (PKR)</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-700" /> Collected</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Disbursed</span>
              </div>
            </div>

            <div className="h-56 flex items-end justify-between gap-3 pt-4 border-b border-slate-200 pb-2">
              {monthlySeries.map((m) => {
                const colH = Math.max(4, Math.round((m.collected / maxMonthVal) * 165));
                const disH = Math.max(4, Math.round((m.disbursed / maxMonthVal) * 165));
                return (
                  <div key={m.monthKey} className="flex-1 flex flex-col items-center gap-2">
                    <div className="w-full flex items-end justify-center gap-1.5 h-44">
                      <div
                        title={`Collected: ${formatPKR(m.collected)}`}
                        className="w-5 sm:w-7 rounded-t-md bg-emerald-700 hover:bg-emerald-800 transition"
                        style={{ height: `${colH}px` }}
                      />
                      <div
                        title={`Disbursed: ${formatPKR(m.disbursed)}`}
                        className="w-5 sm:w-7 rounded-t-md bg-amber-500 hover:bg-amber-600 transition"
                        style={{ height: `${disH}px` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-600">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Fund Breakdown Pie-Bar Combo */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Fund / Cost-Center Breakdown</h2>
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div
                className="w-32 h-32 rounded-full shrink-0 border-4 border-white shadow-inner relative"
                style={{
                  background: gradientStops
                    ? `conic-gradient(${gradientStops})`
                    : "#e2e8f0",
                }}
              >
                <div className="absolute inset-5 rounded-full bg-white flex items-center justify-center text-[11px] font-bold text-slate-700">
                  Funds
                </div>
              </div>
              <div className="flex-1 w-full space-y-2.5">
                {fundBreakdown.map((f, i) => (
                  <div key={f.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700 truncate flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                        />
                        {f.name}
                      </span>
                      <span className="font-mono text-slate-900 font-bold">{f.percentage}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${f.percentage}%`,
                          backgroundColor: PIE_COLORS[i % PIE_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Lists: Recent Receipts, Recent Disbursements, Top 5 Donors */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-slate-900">Recent Donation Receipts</h2>
              <Link href="/donations/receipts" className="text-xs font-semibold text-emerald-800 hover:underline">
                View All →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {recentReceipts.map((r) => (
                <div key={r.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{r.donorName}</div>
                    <div className="text-slate-500">
                      {r.receiptNo} · {r.receiptDate} · Voucher: {r.voucherNo || "-"}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-emerald-800">
                    {formatNum(r.totalAmount)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-slate-900">Recent Disbursement Batches</h2>
              <Link href="/donations/disbursements" className="text-xs font-semibold text-emerald-800 hover:underline">
                Manage →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {recentDisbursements.map((b) => (
                <div key={b.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{b.title}</div>
                    <div className="text-slate-500">
                      {b.batchNo} · {b.batchDate}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-slate-900">{formatNum(b.totalAmount)}</div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        b.status === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : b.status === "approved"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Top 5 Donors</h2>
            <div className="space-y-3 text-xs">
              {topDonors.map((d, i) => (
                <div key={d.id} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-900 font-bold text-[10px] flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <div className="truncate">
                      <div className="font-semibold text-slate-900 truncate">{d.name}</div>
                      <div className="text-[11px] text-slate-500">{d.count} receipt(s)</div>
                    </div>
                  </div>
                  <div className="font-mono font-bold text-emerald-800 shrink-0">
                    {formatPKR(d.total)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ErpShell>
  );
}
