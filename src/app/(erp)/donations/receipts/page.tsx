"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import { useToast } from "@/components/Providers";
import { exportPDF, formatNum, printReceiptA4, printThermal } from "@/lib/exports";
import { useListQuery } from "@/hooks/use-list-query";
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
import { readJson } from "@/lib/http";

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
  const [modalOpen, setModalOpen] = useState(false);
  const [viewReceipt, setViewReceipt] = useState<ReceiptRow | null>(null);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<Record<string, unknown> | null>(null);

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

  const blankForm = () => ({
    receiptDate: new Date().toISOString().slice(0, 10),
    donationDate: new Date().toISOString().slice(0, 10),
    donorId: "",
    restrictFund: true,
    costCenterId: "",
    instrumentNo: "",
    instrumentDate: new Date().toISOString().slice(0, 10),
    voucherType: "BRV",
    remarks: "",
    lines: [
      {
        doneeId: "",
        category: "General Relief",
        amount: "",
        fromDate: new Date().toISOString().slice(0, 10),
        toDate: new Date().toISOString().slice(0, 10),
        remarks: "",
      },
    ],
  });

  const {
    rows,
    total,
    page,
    pageSize,
    totalPages,
    isLoading,
    isFetching,
    error,
    searchInput,
    setSearch,
    setPage,
    setPageSize,
    fetchAllRows,
    refresh,
  } = useListQuery<ReceiptRow>({ url: "/api/donations/receipts", pageSize: 25 });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/donations/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to save receipt");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast(`Receipt ${json.row.receiptNo} saved & voucher ${json.row.voucherNo} posted!`);
      // Stay on the entry screen so the receipt can be printed straight away.
      setSavedReceipt((json?.row as Record<string, unknown>) ?? { ...form });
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
      qc.invalidateQueries({ queryKey: ["list"] });
      toast("Receipt and linked voucher cancelled");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/donations/receipts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      if (rows.length === 1 && page > 1) setPage(page - 1);
      toast("Receipt deleted");
    },
  });

  const handleEmail = async (r: ReceiptRow) => {
    const res = await fetch(`/api/donations/receipts/${r.id}/email`, { method: "POST" });
    const json = await readJson(res);
    if (res.ok) {
      toast(`Receipt PDF emailed to ${json.outbox.toEmail} (logged to outbox)`);
    } else {
      toast(json.error || "Email failed", "error");
    }
  };

  const savedIndex = savedReceipt
    ? rows.findIndex((row) => row.id === Number(savedReceipt.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };
  const fullSavedReceipt = savedIndex >= 0 ? rows[savedIndex] : null;

  const printSavedReceipt = () => {
    if (!fullSavedReceipt) return;
    printReceiptA4({
      receiptNo: fullSavedReceipt.receiptNo,
      receiptDate: fullSavedReceipt.receiptDate,
      donationDate: fullSavedReceipt.donationDate,
      donorName: fullSavedReceipt.donorName,
      donorPhone: fullSavedReceipt.donorPhone,
      restrictFund: fullSavedReceipt.restrictFund,
      fundName: fullSavedReceipt.fundName,
      voucherNo: fullSavedReceipt.voucherNo,
      instrumentNo: fullSavedReceipt.instrumentNo,
      totalAmount: Number(fullSavedReceipt.totalAmount || 0),
      remarks: fullSavedReceipt.remarks,
      lines: (fullSavedReceipt.lines || []).map((line) => ({
        doneeName: line.doneeName,
        category: line.category,
        amount: Number(line.amount || 0),
        fromDate: line.fromDate,
        toDate: line.toDate,
        remarks: line.remarks,
      })),
      distributions: (fullSavedReceipt.distributions || []).map((d) => ({
        monthLabel: d.monthLabel,
        doneeName: d.doneeName,
        amount: Number(d.amount || 0),
      })),
    });
  };

  const pdfSavedReceipt = () => {
    const row = fullSavedReceipt;
    exportPDF(
      `Receipt ${row?.receiptNo || String(savedReceipt?.receiptNo ?? "")}`,
      [
        { key: "donee", label: "Donee" },
        { key: "category", label: "Category" },
        { key: "period", label: "Period" },
        { key: "amount", label: "Amount" },
      ],
      (row?.lines || []).map((line) => ({
        donee: line.doneeName || "General Welfare",
        category: line.category,
        period: `${line.fromDate} → ${line.toDate}`,
        amount: Number(line.amount || 0),
      })),
      "portrait"
    );
  };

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
              value={searchInput}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt no, donor, voucher..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <ExportButtons
            title="Donation Receipts"
            filename="donation-receipts"
            table="donationReceipts"
            columns={exportCols}
            rows={rows as unknown as Record<string, unknown>[]}
            fetchRows={fetchAllRows}
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600">
              {error}
              <button onClick={refresh} className="ml-2 underline font-semibold">
                Retry
              </button>
            </div>
          ) : isLoading ? (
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

          {total > 0 && (
            <Pagination
              total={total}
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              isLoading={isFetching}
              itemLabel="receipts"
            />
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
            className="entry-form bg-white rounded-2xl shadow-xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">New Donation Receipt</h3>
                <p className="text-xs text-slate-500">Auto-splits period into monthly distributions & posts CRV/BRV voucher</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setSavedReceipt(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-3">
              {savedReceipt && (
                <EntrySuccessActions
                  title={`Receipt ${String(savedReceipt.receiptNo ?? "")}`}
                  summary={`Receipt ${String(savedReceipt.receiptNo ?? "")} saved${
                    savedReceipt.voucherNo ? ` · voucher ${String(savedReceipt.voucherNo)}` : ""
                  }`}
                  fields={[
                    { label: "Receipt No", value: String(savedReceipt.receiptNo ?? "") },
                    { label: "Receipt Date", value: String(savedReceipt.receiptDate ?? "") },
                    { label: "Donation Date", value: String(savedReceipt.donationDate ?? "") },
                    { label: "Donor", value: fullSavedReceipt?.donorName || "-" },
                    { label: "Amount", value: formatNum(String(savedReceipt.totalAmount ?? "0")) },
                    { label: "Voucher No", value: String(savedReceipt.voucherNo ?? "") },
                    { label: "Instrument", value: String(savedReceipt.instrumentNo ?? "") },
                    { label: "Status", value: String(savedReceipt.status ?? "posted") },
                  ]}
                  onNew={() => {
                    setSavedReceipt(null);
                    setForm(blankForm());
                  }}
                  onClose={() => {
                    setModalOpen(false);
                    setSavedReceipt(null);
                  }}
                  onPrint={fullSavedReceipt ? printSavedReceipt : undefined}
                  onPdf={fullSavedReceipt ? pdfSavedReceipt : undefined}
                  onPrev={
                    nav.previous
                      ? () => setSavedReceipt(nav.previous as unknown as Record<string, unknown>)
                      : undefined
                  }
                  onNext={
                    nav.next
                      ? () => setSavedReceipt(nav.next as unknown as Record<string, unknown>)
                      : undefined
                  }
                  hasPrev={Boolean(nav.previous)}
                  hasNext={Boolean(nav.next)}
                  position={nav.position}
                  busy={createMutation.isPending}
                />
              )}
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Donor *</label>
                  <LookupSelect
                    entity="donors"
                    required
                    value={form.donorId}
                    onChange={(value) => setForm({ ...form, donorId: value })}
                    placeholder="Select Donor..."
                    emptyLabel="Clear donor"
                  />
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
                  <LookupSelect
                    entity="costCenters"
                    value={form.costCenterId}
                    onChange={(value) => setForm({ ...form, costCenterId: value })}
                    placeholder="General Fund"
                    emptyLabel="General Fund (no cost center)"
                  />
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
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-x-2 gap-y-1 items-end entry-lines-row py-1">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Donee</label>
                      <LookupSelect
                        entity="donees"
                        value={line.doneeId}
                        onChange={(value) => {
                          const updated = [...form.lines];
                          updated[idx].doneeId = value;
                          setForm({ ...form, lines: updated });
                        }}
                        placeholder="General Welfare"
                        emptyLabel="General Welfare (no specific donee)"
                      />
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
                onClick={() => {
                  setModalOpen(false);
                  setSavedReceipt(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                Close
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
