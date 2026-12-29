"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatPKR, formatNum } from "@/lib/exports";
import {
  HeartHandshake,
  LogOut,
  Receipt,
  Users,
  Calendar,
  Image as ImageIcon,
} from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export default function DonorDashboardPage() {
  const router = useRouter();

  const { data, isLoading, error } = useQuery({
    queryKey: ["donor-portal-dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/portal/donor/dashboard");
      if (res.status === 401) {
        router.push("/donor/login");
        throw new Error("Please sign in");
      }
      return readJson(res);
    },
  });

  const handleSignOut = async () => {
    await fetch("/api/portal/donor/logout", { method: "POST" });
    router.push("/donor/login");
  };

  if (isLoading) {
    return <div className="min-h-screen bg-slate-50 p-10 text-center text-sm text-slate-500">Loading your Donor Impact Portal...</div>;
  }

  if (error || !data?.donor) {
    return null;
  }

  const { donor, stats, receipts, distributions, supportedDonees, impactMedia } = data;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-emerald-950 text-white border-b border-emerald-900 px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HeartHandshake className="w-7 h-7 text-amber-400" />
            <div>
              <div className="font-bold text-base">Donor Portal — {donor.name}</div>
              <div className="text-xs text-emerald-200">
                Membership: {donor.membershipNo} · Type: {donor.donorType} · Support: {donor.supportType}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs font-semibold text-emerald-200 hover:text-white">
              Public Site
            </Link>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-xs font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Total Contributed</div>
            <div className="text-2xl font-extrabold text-emerald-900 mt-1">
              {formatPKR(stats.totalGiven)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Official Receipts</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.receiptCount}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Lives Touched</div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">{stats.livesTouched}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Supported Families</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.doneesCount}</div>
          </div>
        </div>

        {/* Supported Donees & Impact Media */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Users className="w-4 h-4 text-emerald-700" /> Supported Donees & Beneficiaries
            </div>
            <div className="space-y-3">
              {(supportedDonees || []).map((d: { id: number; name: string; category: string; problemType: string; pictureUrl: string; caseHistory: string; familyMembers: number }) => (
                <div key={d.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <AppImage
                    src={d.pictureUrl || "/images/hero-welfare.png"}
                    alt={d.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 border"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-slate-900 text-sm">{d.name}</div>
                    <div className="text-emerald-800 font-semibold">
                      {d.category} · {d.problemType} · {d.familyMembers} family member(s)
                    </div>
                    <p className="text-slate-600">{d.caseHistory}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ImageIcon className="w-4 h-4 text-emerald-700" /> Impact Media From the Field
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {(impactMedia || []).map((m: { id: string | number; mediaUrl: string; mediaType: string; mediaTitle: string; doneeName: string; caption: string }) => (
                <div key={m.id} className="border border-slate-200 rounded-xl overflow-hidden">
                  {m.mediaType === "video" ? (
                    <video src={m.mediaUrl} controls className="h-32 w-full object-cover bg-black" />
                  ) : (
                    <AppImage src={m.mediaUrl} alt={m.mediaTitle} className="h-32 w-full object-cover" />
                  )}
                  <div className="p-2.5 text-xs">
                    <div className="font-bold text-slate-900">{m.mediaTitle}</div>
                    <div className="text-emerald-700 text-[11px]">{m.doneeName}</div>
                    <div className="text-slate-600 text-[11px] mt-0.5">{m.caption}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Month-wise Support Schedule */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Calendar className="w-4 h-4 text-emerald-700" /> Month-Wise Support Schedule
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">Month</th>
                  <th className="px-3 py-2">Donee</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Fund</th>
                  <th className="px-3 py-2 text-right">Allocated (PKR)</th>
                  <th className="px-3 py-2 text-right">Disbursed (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(distributions || []).map((d: { id: number; monthLabel: string; doneeName: string; doneeCategory: string; fundName: string; amount: string; disbursedAmount: string }) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2 font-semibold">{d.monthLabel}</td>
                    <td className="px-3 py-2">{d.doneeName || "General"}</td>
                    <td className="px-3 py-2">{d.doneeCategory || "-"}</td>
                    <td className="px-3 py-2">{d.fundName || "General Relief"}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatNum(d.amount)}</td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-800">{formatNum(d.disbursedAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Receipt History */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Receipt className="w-4 h-4 text-emerald-700" /> Official Receipt History
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">Receipt No</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Voucher Ref</th>
                  <th className="px-3 py-2">Instrument Ref</th>
                  <th className="px-3 py-2">Purpose</th>
                  <th className="px-3 py-2">Remarks</th>
                  <th className="px-3 py-2 text-right">Amount (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(receipts || []).map((r: { id: number; receiptNo: string; receiptDate: string; voucherNo: string; instrumentNo: string; purpose?: string; adminShareAmount?: string; programAmount?: string; remarks: string; totalAmount: string }) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-bold text-emerald-900">{r.receiptNo}</td>
                    <td className="px-3 py-2">{r.receiptDate}</td>
                    <td className="px-3 py-2 font-mono">{r.voucherNo || "-"}</td>
                    <td className="px-3 py-2">{r.instrumentNo || "Cash"}</td>
                    <td className="px-3 py-2">
                      {r.purpose === "NGO Operations" ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
                          NGO operations
                        </span>
                      ) : (
                        <span className="text-slate-600">
                          Beneficiaries
                          {Number(r.adminShareAmount || 0) > 0
                            ? ` (NGO share PKR ${formatNum(r.adminShareAmount || 0)})`
                            : ""}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{r.remarks}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{formatNum(r.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
