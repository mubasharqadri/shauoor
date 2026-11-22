"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum, printReceiptA4, printThermal } from "@/lib/exports";
import {
  Plus,
  Search,
  Eye,
  Printer,
  Mail,
  Ban,
  Trash2,
  X,
  Check,
  Receipt as ReceiptIcon,
} from "lucide-react";

interface ReceiptRow {
  id: number;
  receiptNo: string;
  receiptDate: string;
  donationDate: string;
  donorId: number;
  donorName: string;
  donorPhone: string;
  restrictFund: boolean;
  costCenterId: number | null;
  fundName: string;
  instrumentNo: string;
  instrumentDate: string;
  voucherType: string;
  voucherId: number | null;
  voucherNo: string;
  totalAmount: string;
  remarks: string;
  status: string;
  lines: Array<{
    id: number;
    doneeId: number | null;
    doneeName: string;
    guardianName: string;
    category: string;
    amount: string;
    fromDate: string;
    toDate: string;
    remarks: string;
  }>;
  distributions: Array<{
    id: number;
    monthLabel: string;
    doneeName: string;
    amount: string;
  }>;
}

export default function DonationReceiptsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [viewReceipt, setViewReceipt] = useState<ReceiptRow | null>(null);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    receiptDate: today,
    donationDate: today,
    donorId: "",
    restrictFund: true,
    costCenterId: "",
    instrumentNo: "",
    instrumentDate: today,
    voucherType: "BRV",
    remarks: "",
    lines: [
      {
        doneeId: "",
        category: "General Relief",
        amount: "",
        fromDate: today,
        toDate: today,
        remarks: "",
      },
    ],
  });

  const { data, isLoading } = useQuery<{ rows: ReceiptRow[] }>({
    queryKey: ["receipts", search],
    queryFn: async () => {
      const res = await fetch(`/api/donations/receipts?q=${encodeURIComponent(search)}`);
      return res.json();
    },
  });

  const { data: donorsData } = useQuery<{ rows: Array<{ id: number; name: string; membershipNo: string }> }>({
    queryKey: ["donors-mini"],
    queryFn: async () => (await fetch("/api/donations/donors")).json(),
  });

  const { data: doneesData } = useQuery<{ rows: Array<{ id: number; name: string; guardianName: string; category: string }> }>({
    queryKey: ["donees-mini"],
    queryFn: async () => (await fetch("/api/donations/donees")).json(),
  });

  const { data: locData } = useQuery<{ costCenters: Array<{ id: number; name: string }> }>({
    queryKey: ["setup-locations"],
    queryFn: async () => (await fetch("/api/setup/locations")).json(),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/donations/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save receipt");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      toast(`Receipt ${json.row.receiptNo} saved & voucher ${json.row.voucherNo} posted!`);
      setModalOpen(false);
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/donations/receipts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      if (!res.ok) throw new Error("Cancel failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      toast("Receipt and linked voucher cancelled");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/donations/receipts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      toast("Receipt deleted");
    },
  });

  const handleEmail = async (r: ReceiptRow) => {
    const res = await fetch(`/api/donations/receipts/${r.id}/email`, { method: "POST" });
    const json = await res.json();
    if (res.ok) {
      toast(`Receipt PDF emailed to ${json.outbox.toEmail} (logged to outbox)`);
    } else {
      toast(json.error || "Email failed", "error");
    }
  };

  const rows = data?.rows || [];
  const exportCols = [
    { key: "receiptNo", label: "Receipt No" },
    { key: "receiptDate", label: "Date" },
    { key: "donorName", label: "Donor" },
    { key: "fundName", label: "Fund" },
    { key: "voucherNo", label: "Voucher" },
    { key: "totalAmount", label: "Amount (PKR)" },
    { key: "status", label: "Status" },
  ];

  const handlePrintReceipt = (r: ReceiptRow) => {
    printReceiptA4({
      receiptNo: r.receiptNo,
      receiptDate: r.receiptDate,
      donationDate: r.donationDate,
      donorName: r.donorName,
      donorPhone: r.donorPhone,
      restrictFund: r.restrictFund,
      fundName: r.fundName,
      voucherNo: r.voucherNo,
      instrumentNo: r.instrumentNo,
      totalAmount: Number(r.totalAmount),
      remarks: r.remarks,
      lines: r.lines.map((l) => ({
        doneeName: l.doneeName,
        category: l.category,
        amount: Number(l.amount),
        fromDate: l.fromDate,
        toDate: l.toDate,
      })),
      distributions: r.distributions.map((d) => ({
        monthLabel: d.monthLabel,
        doneeName: d.doneeName,
        amount: Number(d.amount),
      })),
    });
  };

  return (
    <ErpShell
      title="Donation Receipts"
      subtitle="Master-detail receipts with month-wise auto-distribution & automatic CRV/BRV double-entry vouchers"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 shadow-sm"
        >
          <Plus className="w-4 h-4" /> New Receipt
        </button>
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
              placeholder="Search receipt no, donor, voucher..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <ExportButtons
            title="Donation Receipts"
            filename="donation-receipts"
            columns={exportCols}
            rows={rows as unknown as Record<string, unknown>[]}
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading receipts...</div>
          ) : rows.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No receipts found.</div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Receipt No</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Donor</th>
                    <th className="px-4 py-3">Fund / Cost Center</th>
                    <th className="px-4 py-3">Auto Voucher</th>
                    <th className="px-4 py-3 text-right">Amount (PKR)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3 font-bold text-emerald-900">{r.receiptNo}</td>
                      <td className="px-4 py-3">{r.receiptDate}</td>
                      <td className="px-4 py-3 font-semibold">{r.donorName}</td>
                      <td className="px-4 py-3">{r.fundName || "General"}</td>
                      <td className="px-4 py-3">
                        {r.voucherId ? (
                          <button
                            onClick={() => setViewVoucherId(r.voucherId)}
                            className="font-mono font-semibold text-emerald-800 underline"
                          >
                            {r.voucherNo}
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatNum(r.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            r.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setViewReceipt(r)}
                            title="View Receipt & Monthly Distribution"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handlePrintReceipt(r)}
                            title="Print A4 Receipt"
                            className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              printThermal(`Receipt ${r.receiptNo}`, [
                                { label: "Date", value: r.receiptDate },
                                { label: "Donor", value: r.donorName },
                                { label: "Voucher", value: r.voucherNo || "-" },
                                { label: "Amount", value: `PKR ${formatNum(r.totalAmount)}` },
                              ])
                            }
                            title="Thermal 80mm"
                            className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                          >
                            <ReceiptIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleEmail(r)}
                            title="Email PDF to Donor"
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                          {r.status === "active" && (
                            <button
                              onClick={() => cancelMutation.mutate(r.id)}
                              title="Cancel Receipt"
                              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete receipt ${r.receiptNo}?`))
                                deleteMutation.mutate(r.id);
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

      {/* Create Receipt Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">New Donation Receipt</h3>
                <p className="text-xs text-slate-500">Auto-splits period into monthly distributions & posts CRV/BRV voucher</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Donor *</label>
                  <select
                    required
                    value={form.donorId}
                    onChange={(e) => setForm({ ...form, donorId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Select Donor...</option>
                    {(donorsData?.rows || []).map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        {d.name} ({d.membershipNo || "No ID"})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Date *</label>
                  <input
                    type="date"
                    required
                    value={form.receiptDate}
                    onChange={(e) => setForm({ ...form, receiptDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Voucher Type *</label>
                  <select
                    value={form.voucherType}
                    onChange={(e) => setForm({ ...form, voucherType: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="BRV">BRV (Bank Receipt)</option>
                    <option value="CRV">CRV (Cash Receipt)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Fund / Cost Center</label>
                  <select
                    value={form.costCenterId}
                    onChange={(e) => setForm({ ...form, costCenterId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">General Fund</option>
                    {(locData?.costCenters || []).map((cc) => (
                      <option key={cc.id} value={String(cc.id)}>
                        {cc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Instrument / Cheque No</label>
                  <input
                    value={form.instrumentNo}
                    onChange={(e) => setForm({ ...form, instrumentNo: e.target.value })}
                    placeholder="Cheque / Online Ref"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 pt-6 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.restrictFund}
                    onChange={(e) => setForm({ ...form, restrictFund: e.target.checked })}
                  />
                  Restrict Use in Fund
                </label>
              </div>

              {/* Detail Lines */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold uppercase text-emerald-800">
                    Receipt Detail Lines (Donee & Period Auto-Distribution)
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        lines: [
                          ...form.lines,
                          { doneeId: "", category: "General Relief", amount: "", fromDate: today, toDate: today, remarks: "" },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    + Add Line
                  </button>
                </div>

                {form.lines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Donee</label>
                      <select
                        value={line.doneeId}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx].doneeId = e.target.value;
                          setForm({ ...form, lines: updated });
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                      >
                        <option value="">General Welfare</option>
                        {(doneesData?.rows || []).map((dn) => (
                          <option key={dn.id} value={String(dn.id)}>
                            {dn.name} ({dn.guardianName || dn.category})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Category</label>
                      <input
                        value={line.category}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx].category = e.target.value;
                          setForm({ ...form, lines: updated });
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Amount *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={line.amount}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx].amount = e.target.value;
                          setForm({ ...form, lines: updated });
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">From Date</label>
                      <input
                        type="date"
                        value={line.fromDate}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx].fromDate = e.target.value;
                          setForm({ ...form, lines: updated });
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">To Date</label>
                      <input
                        type="date"
                        value={line.toDate}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx].toDate = e.target.value;
                          setForm({ ...form, lines: updated });
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-1 text-right">
                      {form.lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              lines: form.lines.filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
              >
                <Check className="w-3.5 h-3.5" />
                {createMutation.isPending ? "Saving..." : "Save Receipt & Post Voucher"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Receipt Modal */}
      {viewReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Receipt {viewReceipt.receiptNo}</h3>
                <p className="text-xs text-slate-500">
                  Donor: {viewReceipt.donorName} · Voucher: {viewReceipt.voucherNo}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handlePrintReceipt(viewReceipt)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print A4
                </button>
                <button onClick={() => setViewReceipt(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              <div>
                <h4 className="font-bold text-emerald-900 mb-2">Detail Lines</h4>
                <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left">Donee</th>
                      <th className="px-3 py-2 text-left">Category</th>
                      <th className="px-3 py-2 text-left">Period</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewReceipt.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2">{l.doneeName || "General Welfare"}</td>
                        <td className="px-3 py-2">{l.category}</td>
                        <td className="px-3 py-2">{l.fromDate} → {l.toDate}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">{formatNum(l.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 className="font-bold text-emerald-900 mb-2">Month-Wise Auto-Distribution</h4>
                <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left">Month</th>
                      <th className="px-3 py-2 text-left">Beneficiary</th>
                      <th className="px-3 py-2 text-right">Allocated (PKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewReceipt.distributions.map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2 font-semibold">{d.monthLabel}</td>
                        <td className="px-3 py-2">{d.doneeName || "General"}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(d.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      <VoucherViewDialog
        voucherId={viewVoucherId}
        onClose={() => setViewVoucherId(null)}
      />
    </ErpShell>
  );
}
