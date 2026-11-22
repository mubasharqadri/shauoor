"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import ImportModal from "@/components/ImportModal";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { VOUCHER_TYPES } from "@/lib/options";
import { formatNum, printVoucherA4 } from "@/lib/exports";
import {
  Plus,
  Search,
  Eye,
  Printer,
  Ban,
  Trash2,
  Upload,
  X,
  Check,
  Pencil,
  PieChart,
} from "lucide-react";

interface VoucherLineDraft {
  accountId: string;
  debit: string;
  credit: string;
  narration: string;
  partnerType: string;
  partnerId: string;
  partnerName: string;
  costCenterId: string;
  analytical: Array<{ costCenterId: string; percentage: string }>;
}

export default function VouchersPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2>(0); // 0=closed, 1=type, 2=lines
  const [voucherType, setVoucherType] = useState("JV");
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().slice(0, 10));
  const [narration, setNarration] = useState("");
  const [lines, setLines] = useState<VoucherLineDraft[]>([
    { accountId: "", debit: "", credit: "", narration: "", partnerType: "", partnerId: "", partnerName: "", costCenterId: "", analytical: [] },
    { accountId: "", debit: "", credit: "", narration: "", partnerType: "", partnerId: "", partnerName: "", costCenterId: "", analytical: [] },
  ]);

  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [editModal, setEditModal] = useState<{ id: number; voucherNo: string; voucherDate: string; narration: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["vouchers", search],
    queryFn: async () =>
      (await fetch(`/api/accounting/vouchers?q=${encodeURIComponent(search)}`)).json(),
  });

  const { data: accData } = useQuery<{ rows: Array<{ id: number; code: string; name: string; type: string }> }>({
    queryKey: ["accounts-mini"],
    queryFn: async () => (await fetch("/api/accounting/accounts")).json(),
  });

  const { data: locData } = useQuery<{ costCenters: Array<{ id: number; name: string }> }>({
    queryKey: ["setup-locations"],
    queryFn: async () => (await fetch("/api/setup/locations")).json(),
  });

  const { data: donorsData } = useQuery<{ rows: Array<{ id: number; name: string }> }>({
    queryKey: ["donors-mini"],
    queryFn: async () => (await fetch("/api/donations/donors")).json(),
  });

  const { data: doneesData } = useQuery<{ rows: Array<{ id: number; name: string }> }>({
    queryKey: ["donees-mini"],
    queryFn: async () => (await fetch("/api/donations/donees")).json(),
  });

  const { data: vendorsData } = useQuery<{ rows: Array<{ id: number; name: string }> }>({
    queryKey: ["vendors-mini"],
    queryFn: async () => (await fetch("/api/vendors")).json(),
  });

  const totalDebit = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const diff = totalDebit - totalCredit;
  const isBalanced = totalDebit > 0 && Math.abs(diff) < 0.01;

  const postMut = useMutation({
    mutationFn: async () => {
      const payload = {
        voucherType,
        voucherDate,
        narration,
        lines: lines.map((l) => ({
          accountId: Number(l.accountId),
          debit: Number(l.debit || 0),
          credit: Number(l.credit || 0),
          narration: l.narration || narration,
          partnerType: l.partnerType,
          partnerId: l.partnerId ? Number(l.partnerId) : null,
          partnerName: l.partnerName,
          costCenterId: l.costCenterId ? Number(l.costCenterId) : null,
          analytical:
            l.analytical.length > 0
              ? l.analytical.map((a) => ({
                  costCenterId: Number(a.costCenterId),
                  percentage: Number(a.percentage),
                }))
              : undefined,
        })),
      };
      const res = await fetch("/api/accounting/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Posting failed");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["vouchers"] });
      toast(`Voucher ${json.row.voucherNo} posted!`);
      setWizardStep(0);
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const cancelMut = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/accounting/vouchers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vouchers"] });
      toast("Voucher cancelled & excluded from financial statements");
    },
  });

  const rows = data?.rows || [];
  const accountsByType = ["Asset", "Liability", "Equity", "Income", "Expense"].map((t) => ({
    type: t,
    items: (accData?.rows || []).filter((a) => a.type === t),
  }));

  const openWizard = () => {
    setVoucherDate(new Date().toISOString().slice(0, 10));
    setNarration("");
    setLines([
      { accountId: "", debit: "", credit: "", narration: "", partnerType: "", partnerId: "", partnerName: "", costCenterId: "", analytical: [] },
      { accountId: "", debit: "", credit: "", narration: "", partnerType: "", partnerId: "", partnerName: "", costCenterId: "", analytical: [] },
    ]);
    setWizardStep(1);
  };

  return (
    <ErpShell
      title="Double-Entry Vouchers"
      subtitle="Type-first wizard (CRV/CPV/BRV/BPV/JV/CV), partner subledger, analytical split & A4 print"
      actions={
        <div className="flex gap-2">
          <button
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            <Upload className="w-3.5 h-3.5" /> CSV Import
          </button>
          <button
            onClick={openWizard}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
          >
            <Plus className="w-4 h-4" /> New Voucher
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search voucher no, type, narration..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <ExportButtons
            title="Accounting Vouchers"
            filename="vouchers"
            columns={[
              { key: "voucherNo", label: "Voucher No" },
              { key: "voucherType", label: "Type" },
              { key: "voucherDate", label: "Date" },
              { key: "narration", label: "Narration" },
              { key: "totalDebit", label: "Amount (PKR)" },
              { key: "status", label: "Status" },
            ]}
            rows={rows}
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading vouchers...</div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Voucher No</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Narration</th>
                    <th className="px-4 py-3 text-right">Debit / Credit (PKR)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((v: {
                    id: number;
                    voucherNo: string;
                    voucherType: string;
                    voucherDate: string;
                    narration: string;
                    totalDebit: string;
                    totalCredit: string;
                    status: string;
                    lines: Array<{
                      accountCode: string;
                      accountName: string;
                      debit: string;
                      credit: string;
                      narration: string;
                      partnerName?: string;
                      costCenterName?: string;
                      analytical?: Array<{ costCenterName: string; percentage: string }>;
                    }>;
                  }) => (
                    <tr key={v.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3 font-bold text-emerald-900 font-mono">{v.voucherNo}</td>
                      <td className="px-4 py-3 font-semibold">{v.voucherType}</td>
                      <td className="px-4 py-3">{v.voucherDate}</td>
                      <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{v.narration}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold">{formatNum(v.totalDebit)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            v.status === "posted"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {v.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setViewVoucherId(v.id)}
                            title="View"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setEditModal({
                                id: v.id,
                                voucherNo: v.voucherNo,
                                voucherDate: v.voucherDate,
                                narration: v.narration,
                              })
                            }
                            title="Edit Date/Narration"
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              printVoucherA4({
                                voucherNo: v.voucherNo,
                                voucherType: v.voucherType,
                                voucherDate: v.voucherDate,
                                narration: v.narration,
                                totalDebit: Number(v.totalDebit),
                                totalCredit: Number(v.totalCredit),
                                status: v.status,
                                lines: (v.lines || []).map((l) => ({
                                  accountCode: l.accountCode,
                                  accountName: l.accountName,
                                  debit: Number(l.debit),
                                  credit: Number(l.credit),
                                  narration: l.narration,
                                  partnerName: l.partnerName,
                                  analyticalText:
                                    l.analytical && l.analytical.length > 0
                                      ? l.analytical
                                          .map((a) => `${a.costCenterName} (${a.percentage}%)`)
                                          .join(", ")
                                      : l.costCenterName || "",
                                })),
                              })
                            }
                            title="Print A4"
                            className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {v.status === "posted" && (
                            <button
                              onClick={() => cancelMut.mutate(v.id)}
                              title="Cancel Voucher"
                              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={async () => {
                              if (window.confirm(`Delete voucher ${v.voucherNo}?`)) {
                                await fetch(`/api/accounting/vouchers/${v.id}`, { method: "DELETE" });
                                qc.invalidateQueries({ queryKey: ["vouchers"] });
                              }
                            }}
                            title="Delete"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Type-First Wizard Step 1 */}
      {wizardStep === 1 && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">Step 1: Select Voucher Type</h3>
                <p className="text-xs text-slate-500">Choose the accounting classification before entering lines</p>
              </div>
              <button onClick={() => setWizardStep(0)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {VOUCHER_TYPES.map((vt) => (
                <button
                  key={vt.code}
                  type="button"
                  onClick={() => {
                    setVoucherType(vt.code);
                    setWizardStep(2);
                  }}
                  className="text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/50 transition space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900 text-sm">{vt.code}</span>
                    <span className="text-[11px] font-semibold text-emerald-700">Select →</span>
                  </div>
                  <div className="font-semibold text-slate-800 text-xs">{vt.label}</div>
                  <div className="text-[11px] text-slate-500">{vt.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Type-First Wizard Step 2: Entry Editor */}
      {wizardStep === 2 && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postMut.mutate();
            }}
            className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step 2: Enter {voucherType} Double-Entry Voucher
                </h3>
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="text-xs text-emerald-700 font-semibold hover:underline"
                >
                  ← Change Voucher Type
                </button>
              </div>
              <button type="button" onClick={() => setWizardStep(0)}><X className="w-4 h-4" /></button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Voucher Date *</label>
                  <input type="date" required value={voucherDate} onChange={(e) => setVoucherDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Master Narration</label>
                  <input value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Describe transaction..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>

              <div className="space-y-3">
                {lines.map((line, idx) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="grid sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold mb-1">Account (Grouped by Type) *</label>
                        <select
                          required
                          value={line.accountId}
                          onChange={(e) => {
                            const next = [...lines];
                            next[idx].accountId = e.target.value;
                            setLines(next);
                          }}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="">Select Account...</option>
                          {accountsByType.map((grp) => (
                            <optgroup key={grp.type} label={grp.type}>
                              {grp.items.map((a) => (
                                <option key={a.id} value={String(a.id)}>
                                  {a.code} — {a.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold mb-1">Debit (PKR)</label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.debit}
                          onChange={(e) => {
                            const next = [...lines];
                            next[idx].debit = e.target.value;
                            if (Number(e.target.value) > 0) next[idx].credit = "";
                            setLines(next);
                          }}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold mb-1">Credit (PKR)</label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.credit}
                          onChange={(e) => {
                            const next = [...lines];
                            next[idx].credit = e.target.value;
                            if (Number(e.target.value) > 0) next[idx].debit = "";
                            setLines(next);
                          }}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold mb-1">Cost Center</label>
                        <select
                          value={line.costCenterId}
                          onChange={(e) => {
                            const next = [...lines];
                            next[idx].costCenterId = e.target.value;
                            setLines(next);
                          }}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="">None / Split Below</option>
                          {(locData?.costCenters || []).map((cc) => (
                            <option key={cc.id} value={String(cc.id)}>{cc.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-1 text-right">
                        {lines.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                            className="p-1.5 text-rose-600"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Partner Subledger & Analytical Split */}
                    <div className="grid sm:grid-cols-12 gap-2 items-center pt-1">
                      <div className="sm:col-span-3">
                        <select
                          value={line.partnerType}
                          onChange={(e) => {
                            const next = [...lines];
                            next[idx].partnerType = e.target.value;
                            next[idx].partnerId = "";
                            next[idx].partnerName = "";
                            setLines(next);
                          }}
                          className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] bg-white"
                        >
                          <option value="">No Partner Subledger</option>
                          <option value="donor">Donor Subledger</option>
                          <option value="donee">Donee Subledger</option>
                          <option value="vendor">Vendor Subledger</option>
                        </select>
                      </div>
                      {line.partnerType && (
                        <div className="sm:col-span-4">
                          <select
                            value={line.partnerId}
                            onChange={(e) => {
                              const next = [...lines];
                              next[idx].partnerId = e.target.value;
                              const list =
                                line.partnerType === "donor"
                                  ? donorsData?.rows || []
                                  : line.partnerType === "donee"
                                  ? doneesData?.rows || []
                                  : vendorsData?.rows || [];
                              const found = list.find((p) => String(p.id) === e.target.value);
                              next[idx].partnerName = found?.name || "";
                              setLines(next);
                            }}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] bg-white"
                          >
                            <option value="">Select {line.partnerType}...</option>
                            {(line.partnerType === "donor"
                              ? donorsData?.rows || []
                              : line.partnerType === "donee"
                              ? doneesData?.rows || []
                              : vendorsData?.rows || []
                            ).map((p) => (
                              <option key={p.id} value={String(p.id)}>{p.name}</option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div className="sm:col-span-5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...lines];
                            next[idx].analytical = [
                              ...next[idx].analytical,
                              { costCenterId: String(locData?.costCenters?.[0]?.id || ""), percentage: "50" },
                            ];
                            setLines(next);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:underline"
                        >
                          <PieChart className="w-3 h-3" /> + Analytical Split %
                        </button>
                      </div>
                    </div>

                    {line.analytical.length > 0 && (
                      <div className="pl-4 border-l-2 border-amber-300 space-y-1">
                        {line.analytical.map((a, aIdx) => (
                          <div key={aIdx} className="flex gap-2 items-center">
                            <select
                              value={a.costCenterId}
                              onChange={(e) => {
                                const next = [...lines];
                                next[idx].analytical[aIdx].costCenterId = e.target.value;
                                setLines(next);
                              }}
                              className="rounded border px-2 py-1 text-[11px] bg-white"
                            >
                              {(locData?.costCenters || []).map((cc) => (
                                <option key={cc.id} value={String(cc.id)}>{cc.name}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              value={a.percentage}
                              onChange={(e) => {
                                const next = [...lines];
                                next[idx].analytical[aIdx].percentage = e.target.value;
                                setLines(next);
                              }}
                              className="w-20 rounded border px-2 py-1 text-[11px]"
                              placeholder="%"
                            />
                            <span className="text-[11px] text-slate-500">%</span>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...lines];
                                next[idx].analytical = next[idx].analytical.filter((_, j) => j !== aIdx);
                                setLines(next);
                              }}
                              className="text-rose-600 text-xs"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setLines([
                      ...lines,
                      { accountId: "", debit: "", credit: "", narration: "", partnerType: "", partnerId: "", partnerName: "", costCenterId: "", analytical: [] },
                    ])
                  }
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  + Add Voucher Line
                </button>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-wrap justify-between items-center gap-3">
              <div className="flex gap-6 text-xs font-mono">
                <span>Total Debit: <strong>{formatNum(totalDebit)}</strong></span>
                <span>Total Credit: <strong>{formatNum(totalCredit)}</strong></span>
                <span className={isBalanced ? "text-emerald-700 font-bold" : "text-rose-600 font-bold"}>
                  Difference: {formatNum(diff)} {isBalanced ? "✓ Balanced" : "(Must equal 0)"}
                </span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setWizardStep(0)} className="px-4 py-2 rounded-lg border bg-white text-xs font-semibold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isBalanced || postMut.isPending}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" /> Post Balanced Voucher
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit Date/Narration Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-bold text-slate-900">Edit {editModal.voucherNo}</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Voucher Date</label>
              <input
                type="date"
                value={editModal.voucherDate}
                onChange={(e) => setEditModal({ ...editModal, voucherDate: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Narration</label>
              <textarea
                rows={3}
                value={editModal.narration}
                onChange={(e) => setEditModal({ ...editModal, narration: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditModal(null)} className="px-3 py-1.5 border rounded-lg text-xs">Cancel</button>
              <button
                onClick={async () => {
                  await fetch(`/api/accounting/vouchers/${editModal.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      voucherDate: editModal.voucherDate,
                      narration: editModal.narration,
                    }),
                  });
                  qc.invalidateQueries({ queryKey: ["vouchers"] });
                  toast("Voucher updated");
                  setEditModal(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Accounting Vouchers"
        templateColumns={[
          { key: "voucherNo", label: "Voucher No" },
          { key: "voucherType", label: "Type" },
          { key: "voucherDate", label: "Date" },
          { key: "accountCode", label: "Account Code" },
          { key: "debit", label: "Debit" },
          { key: "credit", label: "Credit" },
          { key: "narration", label: "Narration" },
        ]}
        sampleRow={{
          voucherNo: "JV-2026-9001",
          voucherType: "JV",
          voucherDate: "2026-04-01",
          accountCode: "5200",
          debit: 5000,
          credit: 0,
          narration: "Office stationery",
        }}
        onUpload={async (importRows) => {
          const res = await fetch("/api/accounting/vouchers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ importRows }),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || "Import failed");
          qc.invalidateQueries({ queryKey: ["vouchers"] });
          toast(`Imported ${json.rows?.length || 1} voucher(s)`);
        }}
      />

      <VoucherViewDialog voucherId={viewVoucherId} onClose={() => setViewVoucherId(null)} />
    </ErpShell>
  );
}
