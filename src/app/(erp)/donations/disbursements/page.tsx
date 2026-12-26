"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum, printDisbursementA4 } from "@/lib/exports";
import { useListQuery } from "@/hooks/use-list-query";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import {
  Plus,
  Search,
  CheckCircle2,
  Banknote,
  Ban,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import { readJson } from "@/lib/http";

interface BatchRow {
  id: number;
  batchNo: string;
  title: string;
  batchDate: string;
  programName: string;
  voucherType: string;
  voucherId: number | null;
  voucherNo: string;
  totalAmount: string;
  status: string;
  generatedBy: string;
  approvedBy: string;
  proceededBy: string;
  lines: Array<{
    id: number;
    receiptNo: string;
    donorName: string;
    doneeName: string;
    doneeCategory: string;
    programName: string;
    paidAmount: string;
  }>;
}

export default function DisbursementsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    title: "",
    batchDate: today,
    costCenterId: "",
    voucherType: "CPV",
    notes: "",
    lines: [
      {
        receiptId: "",
        receiptNo: "",
        receiptDate: "",
        donorId: "",
        donorName: "",
        doneeId: "",
        doneeName: "",
        doneeCategory: "",
        programName: "",
        paidAmount: "",
        remarks: "",
      },
    ],
  });

  const [savedBatch, setSavedBatch] = useState<Record<string, unknown> | null>(null);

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
  } = useListQuery<BatchRow>({
    url: "/api/donations/disbursements",
    pageSize: 25,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/donations/disbursements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to create batch");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["disbursements"] });
      toast(`Disbursement batch ${json.row.batchNo} created (Draft)`);
      // Stay in the form so the batch can be printed straight away.
      setSavedBatch((json?.row as Record<string, unknown>) ?? { ...form });
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "approve" | "pay" | "cancel" }) => {
      const res = await fetch(`/api/donations/disbursements/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Action failed");
      return json;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["disbursements"] });
      toast(`Batch ${vars.action === "pay" ? "marked Paid & voucher posted!" : vars.action + "d"}`);
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/donations/disbursements/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disbursements"] });
      toast("Batch deleted");
    },
  });

  const exportCols = [
    { key: "batchNo", label: "Batch No" },
    { key: "title", label: "Title" },
    { key: "batchDate", label: "Date" },
    { key: "programName", label: "Program" },
    { key: "voucherNo", label: "Voucher" },
    { key: "totalAmount", label: "Amount (PKR)" },
    { key: "status", label: "Status" },
  ];

  const savedIndex = savedBatch
    ? rows.findIndex((row) => row.id === Number(savedBatch.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };
  const fullSavedBatch = savedIndex >= 0 ? rows[savedIndex] : null;

  const printSavedBatch = () => {
    if (!fullSavedBatch) return;
    printDisbursementA4({
      batchNo: fullSavedBatch.batchNo,
      title: fullSavedBatch.title,
      batchDate: fullSavedBatch.batchDate,
      programName: fullSavedBatch.programName,
      voucherNo: fullSavedBatch.voucherNo,
      status: fullSavedBatch.status,
      totalAmount: Number(fullSavedBatch.totalAmount || 0),
      lines: (fullSavedBatch.lines || []).map((line) => ({
        receiptNo: line.receiptNo,
        donorName: line.donorName,
        doneeName: line.doneeName,
        doneeCategory: line.doneeCategory,
        programName: line.programName,
        paidAmount: Number(line.paidAmount || 0),
      })),
    });
  };

  return (
    <ErpShell
      title="Welfare Disbursements"
      subtitle="Batch → lines workflow (Draft → Approved → Paid) with auto CPV/BPV double-entry posting"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
        >
          <Plus className="w-4 h-4" /> New Disbursement Batch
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
              placeholder="Search batch no, title, status..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <ExportButtons
            title="Welfare Disbursements"
            filename="disbursements"
            table="disbursementBatches"
            columns={exportCols}
            rows={rows as unknown as Record<string, unknown>[]}
            fetchRows={fetchAllRows}
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600">
              {error}
              <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
            </div>
          ) : isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading disbursement batches...</div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Batch No</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Workflow Trail</th>
                    <th className="px-4 py-3">Voucher</th>
                    <th className="px-4 py-3 text-right">Total (PKR)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Workflow & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((b) => (
                    <tr key={b.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3 font-bold text-emerald-900">{b.batchNo}</td>
                      <td className="px-4 py-3 font-semibold">{b.title}</td>
                      <td className="px-4 py-3">{b.batchDate}</td>
                      <td className="px-4 py-3 text-[11px] text-slate-500">
                        Gen: {b.generatedBy || "-"}
                        {b.approvedBy ? ` · App: ${b.approvedBy}` : ""}
                        {b.proceededBy ? ` · Paid: ${b.proceededBy}` : ""}
                      </td>
                      <td className="px-4 py-3">
                        {b.voucherId ? (
                          <button
                            onClick={() => setViewVoucherId(b.voucherId)}
                            className="font-mono font-semibold text-emerald-800 underline"
                          >
                            {b.voucherNo}
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatNum(b.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            b.status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : b.status === "approved"
                              ? "bg-amber-100 text-amber-800"
                              : b.status === "cancelled"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {b.status === "draft" && (
                            <button
                              onClick={() => actionMutation.mutate({ id: b.id, action: "approve" })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-50 text-amber-900 font-semibold hover:bg-amber-100"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Approve
                            </button>
                          )}
                          {(b.status === "draft" || b.status === "approved") && (
                            <button
                              onClick={() => actionMutation.mutate({ id: b.id, action: "pay" })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-800 text-white font-semibold hover:bg-emerald-900"
                            >
                              <Banknote className="w-3 h-3" /> Mark Paid
                            </button>
                          )}
                          <button
                            onClick={() =>
                              printDisbursementA4({
                                batchNo: b.batchNo,
                                title: b.title,
                                batchDate: b.batchDate,
                                programName: b.programName,
                                voucherNo: b.voucherNo,
                                status: b.status,
                                totalAmount: Number(b.totalAmount),
                                lines: b.lines.map((l) => ({
                                  ...l,
                                  paidAmount: Number(l.paidAmount),
                                })),
                              })
                            }
                            title="Print A4"
                            className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {b.status !== "cancelled" && (
                            <button
                              onClick={() => actionMutation.mutate({ id: b.id, action: "cancel" })}
                              title="Cancel"
                              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete batch ${b.batchNo}?`))
                                deleteMutation.mutate(b.id);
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
              itemLabel="batches"
            />
          )}
        </div>
      </div>

      {/* Create Batch Modal */}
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
              <h3 className="text-base font-bold text-slate-900">New Disbursement Batch</h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setSavedBatch(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedBatch && (
              <div className="px-4 pt-3">
                <EntrySuccessActions
                  title={`Disbursement batch ${String(savedBatch.batchNo ?? "")}`}
                  summary={`Batch ${String(savedBatch.batchNo ?? "")} saved · ${String(savedBatch.status ?? "draft")}`}
                  fields={[
                    { label: "Batch No", value: String(savedBatch.batchNo ?? "") },
                    { label: "Title", value: String(savedBatch.title ?? "") },
                    { label: "Date", value: String(savedBatch.batchDate ?? "") },
                    { label: "Program", value: String(savedBatch.programName ?? "") },
                    { label: "Amount", value: formatNum(String(savedBatch.totalAmount ?? "0")) },
                    { label: "Status", value: String(savedBatch.status ?? "") },
                    { label: "Voucher No", value: String(savedBatch.voucherNo ?? "") },
                  ]}
                  onNew={() => {
                    setSavedBatch(null);
                    setForm({
                      ...form,
                      title: "",
                      notes: "",
                      lines: [
                        {
                          receiptId: "",
                          receiptNo: "",
                          receiptDate: "",
                          donorId: "",
                          donorName: "",
                          doneeId: "",
                          doneeName: "",
                          doneeCategory: "",
                          programName: "",
                          paidAmount: "",
                          remarks: "",
                        },
                      ],
                    });
                  }}
                  onClose={() => {
                    setModalOpen(false);
                    setSavedBatch(null);
                  }}
                  onPrint={fullSavedBatch ? printSavedBatch : undefined}
                  onPrev={
                    nav.previous
                      ? () => setSavedBatch(nav.previous as unknown as Record<string, unknown>)
                      : undefined
                  }
                  onNext={
                    nav.next
                      ? () => setSavedBatch(nav.next as unknown as Record<string, unknown>)
                      : undefined
                  }
                  hasPrev={Boolean(nav.previous)}
                  hasNext={Boolean(nav.next)}
                  position={nav.position}
                  busy={createMutation.isPending}
                />
              </div>
            )}

            <div className="p-5 overflow-y-auto space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Title *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Monthly Widow & Ration Stipend"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Date *</label>
                  <input
                    type="date"
                    required
                    value={form.batchDate}
                    onChange={(e) => setForm({ ...form, batchDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Voucher Type</label>
                  <select
                    value={form.voucherType}
                    onChange={(e) => setForm({ ...form, voucherType: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="CPV">CPV (Cash Payment)</option>
                    <option value="BPV">BPV (Bank Payment)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Fund / Program</label>
                  <LookupSelect
                    entity="costCenters"
                    value={form.costCenterId}
                    onChange={(value) => setForm({ ...form, costCenterId: value })}
                    placeholder="General Welfare"
                    emptyLabel="General Welfare (no cost center)"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold uppercase text-emerald-800">Beneficiary Lines</h4>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        lines: [
                          ...form.lines,
                          {
                            receiptId: "",
                            receiptNo: "",
                            receiptDate: "",
                            donorId: "",
                            donorName: "",
                            doneeId: "",
                            doneeName: "",
                            doneeCategory: "",
                            programName: "",
                            paidAmount: "",
                            remarks: "",
                          },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    + Add Line
                  </button>
                </div>
                {form.lines.map((line, idx) => (
                  <div key={idx} className="grid sm:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Source Receipt Ref</label>
                      <LookupSelect
                        entity="receipts"
                        value={line.receiptId}
                        onChange={(value) => {
                          const updated = [...form.lines];
                          updated[idx].receiptId = value;
                          setForm({ ...form, lines: updated });
                        }}
                        onSelect={async (option) => {
                          if (!option) return;
                          try {
                            // Hydrate the full receipt (donor, fund, first donee)
                            // only when a receipt is actually picked.
                            const res = await fetch(`/api/donations/receipts/${option.id}`);
                            if (!res.ok) return;
                            const json = await readJson(res);
                            const receipt = json.row;
                            if (!receipt) return;
                            setForm((previous) => {
                              const updated = [...previous.lines];
                              const target = updated[idx];
                              if (!target) return previous;
                              target.receiptNo = receipt.receiptNo ?? "";
                              target.receiptDate = receipt.receiptDate ?? "";
                              target.donorId = String(receipt.donorId ?? "");
                              target.donorName = receipt.donorName ?? "";
                              target.programName = receipt.fundName || "General";
                              const firstLine = receipt.lines?.[0];
                              if (firstLine?.doneeId) {
                                target.doneeId = String(firstLine.doneeId);
                                target.doneeName = firstLine.doneeName ?? "";
                                target.doneeCategory = firstLine.category ?? "";
                              }
                              return { ...previous, lines: updated };
                            });
                          } catch {
                            /* hydration is best-effort; the line can be filled manually */
                          }
                        }}
                        placeholder="Search receipt no..."
                        emptyLabel="No receipt reference"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Donee *</label>
                      <LookupSelect
                        entity="donees"
                        required
                        value={line.doneeId}
                        onChange={(value) => {
                          const updated = [...form.lines];
                          updated[idx].doneeId = value;
                          setForm({ ...form, lines: updated });
                        }}
                        onSelect={async (option) => {
                          if (!option) return;
                          try {
                            const res = await fetch(`/api/donations/donees/${option.id}`);
                            if (!res.ok) return;
                            const json = await readJson(res);
                            const donee = json.row;
                            if (!donee) return;
                            setForm((previous) => {
                              const updated = [...previous.lines];
                              const target = updated[idx];
                              if (!target) return previous;
                              target.doneeName = donee.name ?? option.label;
                              target.doneeCategory = donee.category ?? "";
                              return { ...previous, lines: updated };
                            });
                          } catch {
                            /* best-effort hydration */
                          }
                        }}
                        placeholder="Search donee..."
                        emptyLabel="Clear donee"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Paid Amount (PKR) *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={line.paidAmount}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx].paidAmount = e.target.value;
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
                            setForm({ ...form, lines: form.lines.filter((_, i) => i !== idx) })
                          }
                          className="p-1.5 text-rose-600"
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
                className="px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
              >
                {createMutation.isPending ? "Saving..." : "Create Draft Batch"}
              </button>
            </div>
          </form>
        </div>
      )}

      <VoucherViewDialog
        voucherId={viewVoucherId}
        onClose={() => setViewVoucherId(null)}
      />
    </ErpShell>
  );
}
