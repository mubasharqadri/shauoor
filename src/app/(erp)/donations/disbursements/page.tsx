"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import ImportModal from "@/components/ImportModal";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import ShareActions from "@/components/ShareActions";
import { useToast } from "@/components/Providers";
import { formatNum, printDisbursementA4, reservePrintWindow } from "@/lib/exports";
import { useListQuery } from "@/hooks/use-list-query";
import {
  Plus,
  Search,
  CheckCircle2,
  Banknote,
  Ban,
  Printer,
  Trash2,
  X,
  Eye,
  Pencil,
  Upload,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { readJson } from "@/lib/http";

interface DisbursementLineRow {
  id: number;
  receiptId: number | null;
  receiptNo: string;
  receiptDate: string;
  donorId: number | null;
  donorName: string;
  donorPhone?: string;
  donorEmail?: string;
  donorMembershipNo?: string;
  doneeId: number | null;
  doneeName: string;
  doneeCategory: string;
  programName: string;
  instrumentNo: string;
  instrumentDate: string;
  /** `YYYY-MM` of the receipt's schedule this line settles. */
  monthKey: string;
  paidAmount: string;
  remarks: string;
}

/** One month of a receipt's release schedule (loaded when the receipt is picked). */
interface ScheduleMonth {
  monthKey: string;
  monthLabel: string;
  amount: number;
  disbursedAmount: number;
  remaining: number;
}

interface BatchRow {
  id: number;
  batchNo: string;
  title: string;
  batchDate: string;
  costCenterId: number | null;
  programName: string;
  voucherType: string;
  voucherId: number | null;
  voucherNo: string;
  totalAmount: string;
  notes: string;
  status: string;
  generatedBy: string;
  approvedBy: string;
  proceededBy: string;
  lines: DisbursementLineRow[];
}

interface LineForm {
  clientKey: number;
  membershipNo: string;
  donorId: string;
  donorName: string;
  receiptId: string;
  receiptNo: string;
  receiptDate: string;
  doneeId: string;
  doneeName: string;
  doneeCategory: string;
  programName: string;
  monthKey: string;
  paidAmount: string;
  remarks: string;
}

interface BatchForm {
  title: string;
  batchDate: string;
  costCenterId: string;
  voucherType: string;
  notes: string;
  lines: LineForm[];
}

let nextLineKey = 0;
const blankLine = (): LineForm => ({
  clientKey: ++nextLineKey,
  membershipNo: "",
  donorId: "",
  donorName: "",
  receiptId: "",
  receiptNo: "",
  receiptDate: "",
  doneeId: "",
  doneeName: "",
  doneeCategory: "",
  programName: "",
  monthKey: "",
  paidAmount: "",
  remarks: "",
});

export default function DisbursementsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const today = new Date().toISOString().slice(0, 10);

  const blankForm = (): BatchForm => ({
    title: "",
    batchDate: today,
    costCenterId: "",
    voucherType: "CPV",
    notes: "",
    lines: [blankLine()],
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [form, setForm] = useState<BatchForm>(blankForm);
  /** Month-wise schedule per receipt id, loaded as receipts are referenced. */
  const [schedules, setSchedules] = useState<Record<string, ScheduleMonth[]>>({});

  const loadSchedule = async (receiptId: string) => {
    if (!receiptId || schedules[receiptId]) return;
    try {
      const res = await fetch(`/api/donations/receipts/${receiptId}`);
      if (!res.ok) return;
      const json = await readJson(res);
      const rows = ((json.row?.distributions ?? []) as Array<{
        monthKey: string;
        monthLabel: string;
        amount: string;
        disbursedAmount: string;
      }>).map((row) => {
        const amount = Number(row.amount || 0);
        const disbursed = Number(row.disbursedAmount || 0);
        return {
          monthKey: row.monthKey,
          monthLabel: row.monthLabel || row.monthKey,
          amount,
          disbursedAmount: disbursed,
          remaining: Number((amount - disbursed).toFixed(2)),
        };
      });
      setSchedules((current) => ({ ...current, [receiptId]: rows }));
    } catch {
      /* the schedule is a convenience; the server picks a month anyway */
    }
  };

  /** Months a payment can settle for a receipt; empty → no schedule recorded. */
  const monthsFor = (receiptId: string): ScheduleMonth[] => schedules[receiptId] ?? [];
  const [savedBatch, setSavedBatch] = useState<Record<string, unknown> | null>(null);
  const [viewBatch, setViewBatch] = useState<BatchRow | null>(null);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [unresolved, setUnresolved] = useState<Array<{ reference: string; reason: string }>>([]);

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

  const refreshList = () => {
    qc.invalidateQueries({ queryKey: ["list"] });
    qc.invalidateQueries({ queryKey: ["disbursements"] });
    qc.invalidateQueries({ queryKey: ["vouchers"] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const url = editingId
        ? `/api/donations/disbursements/${editingId}`
        : "/api/donations/disbursements";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { action: "update", ...form } : form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to save batch");
      return json;
    },
    onSuccess: (json) => {
      refreshList();
      setSavedBatch((json?.row as Record<string, unknown>) ?? { ...form });
      if (json?.row?.id) setEditingId(Number(json.row.id));
      setUnresolved(Array.isArray(json?.unresolved) ? json.unresolved : []);
      toast(
        `${editingId ? "Batch updated" : `Batch ${json.row?.batchNo ?? ""} created`}${
          json?.unresolved?.length ? ` · ${json.unresolved.length} unmatched reference(s)` : ""
        }`
      );
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const actionMutation = useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: number;
      action: "approve" | "pay" | "cancel";
    }) => {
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
      refreshList();
      toast(
        vars.action === "pay"
          ? "Batch marked Paid — voucher posted"
          : `Batch ${vars.action === "approve" ? "approved" : "cancelled"}`
      );
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/donations/disbursements/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      refreshList();
      toast("Batch deleted");
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const openCreate = () => {
    setEditingId(null);
    setSavedBatch(null);
    setUnresolved([]);
    setForm(blankForm());
    setModalOpen(true);
  };

  /** Loads a batch with its lines so beneficiaries/references can be attached. */
  const openEdit = async (row: BatchRow) => {
    setEditingId(row.id);
    setSavedBatch(null);
    setUnresolved([]);
    setModalOpen(true);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/donations/disbursements/${row.id}`);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Could not load the batch");
      const batch = json.row as BatchRow;
      setForm({
        title: batch.title,
        batchDate: batch.batchDate,
        costCenterId: batch.costCenterId ? String(batch.costCenterId) : "",
        voucherType: batch.voucherType || "CPV",
        notes: batch.notes || "",
        lines:
          batch.lines.length > 0
            ? batch.lines.map((line) => ({
                clientKey: ++nextLineKey,
                membershipNo: line.donorMembershipNo || "",
                donorId: line.donorId ? String(line.donorId) : "",
                donorName: line.donorName || "",
                receiptId: line.receiptId ? String(line.receiptId) : "",
                receiptNo: line.receiptNo || "",
                receiptDate: line.receiptDate || "",
                doneeId: line.doneeId ? String(line.doneeId) : "",
                doneeName: line.doneeName || "",
                doneeCategory: line.doneeCategory || "",
                programName: line.programName || "",
                monthKey: line.monthKey || "",
                paidAmount: String(line.paidAmount ?? ""),
                remarks: line.remarks || "",
              }))
            : [blankLine()],
      });

      const months = (json.months ?? {}) as Record<string, ScheduleMonth[]>;
      if (Object.keys(months).length > 0) {
        setSchedules((current) => ({ ...current, ...months }));
      }
      for (const line of batch.lines) {
        if (line.receiptId) await loadSchedule(String(line.receiptId));
      }
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setSavedBatch(null);
    setUnresolved([]);
  };

  /**
   * Opens the batch detail dialog with its beneficiary lines.
   * Grid rows are light (no lines), so the dialog hydrates from the detail API.
   */
  const openViewBatch = async (b: BatchRow) => {
    setViewBatch(b);
    if (b.lines && b.lines.length > 0) return;
    try {
      const res = await fetch(`/api/donations/disbursements/${b.id}`);
      const json = await readJson(res);
      if (res.ok && json.row) setViewBatch({ ...b, ...(json.row as BatchRow) });
    } catch {
      /* keep the light row; print hydrates on demand */
    }
  };

  /**
   * Prints one batch sheet.
   *
   * Grid rows do not carry their beneficiary lines, so a row coming from the
   * list is hydrated from `/api/donations/disbursements/:id` before printing —
   * otherwise the sheet would print an empty table.
   */
  const batchForPrint = async (b: BatchRow, paper: "A4" | "A5" = "A4") => {
    // Reserve the tab while the click still counts as a user gesture.
    const target = reservePrintWindow();
    let batch = b;
    if (!batch.lines || batch.lines.length === 0) {
      try {
        const res = await fetch(`/api/donations/disbursements/${b.id}`);
        const json = await readJson(res);
        if (res.ok && json.row) batch = { ...b, ...(json.row as BatchRow) };
        else if (!res.ok) toast(json.error || "Could not load the batch lines.", "error");
      } catch {
        target?.close();
        toast("Could not load the batch lines. Check the connection and try again.", "error");
        return;
      }
    }
    printDisbursementA4(
      {
        batchNo: batch.batchNo,
        title: batch.title,
        batchDate: batch.batchDate,
        programName: batch.programName,
        voucherNo: batch.voucherNo,
        status: batch.status,
        totalAmount: Number(batch.totalAmount),
        lines: (batch.lines || []).map((l) => ({
          receiptNo: l.receiptNo,
          donorName: l.donorName,
          doneeName: l.doneeName,
          doneeCategory: l.doneeCategory,
          programName: l.programName,
          monthKey: l.monthKey,
          paidAmount: Number(l.paidAmount),
        })),
      },
      { paper, target }
    );
  };

  const handleEmail = async (b: BatchRow) => {
    const res = await fetch(`/api/donations/disbursements/${b.id}/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await readJson(res);
    if (res.ok) toast(`Batch sheet emailed to ${json.outbox.toEmail} (logged to outbox)`);
    else toast(json.error || "Email failed", "error");
  };

  const shareMessage = (b: BatchRow) =>
    `Assalam-o-Alaikum,\n\nWelfare disbursement ${b.batchNo} (${b.batchDate}) — ${b.title}\n` +
    `Beneficiaries: ${b.lines?.length ?? 0}\nTotal paid: PKR ${formatNum(b.totalAmount)}\n` +
    `Voucher: ${b.voucherNo || "-"}\n\nShauoor Welfare Society`;

  /* View-dialog navigation: previous / next batch within the current page. */
  const viewBatchIndex = viewBatch ? rows.findIndex((row) => row.id === viewBatch.id) : -1;
  const viewBatchPrevious = viewBatchIndex > 0 ? rows[viewBatchIndex - 1] : null;
  const viewBatchNext =
    viewBatchIndex >= 0 && viewBatchIndex < rows.length - 1 ? rows[viewBatchIndex + 1] : null;

  const exportCols = [
    { key: "batchNo", label: "Batch No" },
    { key: "title", label: "Title" },
    { key: "batchDate", label: "Date" },
    { key: "programName", label: "Program" },
    { key: "voucherNo", label: "Voucher" },
    { key: "totalAmount", label: "Amount (PKR)" },
    { key: "status", label: "Status" },
  ];

  /** One template for the heading row and every beneficiary line row. */
  const LINE_GRID =
    "grid grid-cols-[34px_130px_minmax(160px,1.1fr)_150px_140px_minmax(150px,1fr)_120px_minmax(140px,1fr)_minmax(140px,1fr)_36px]";

  const formTotal = useMemo(
    () => form.lines.reduce((sum, line) => sum + Number(line.paidAmount || 0), 0),
    [form.lines]
  );

  const savedIndex = savedBatch
    ? rows.findIndex((row) => row.id === Number(savedBatch.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };
  const fullSavedBatch = savedIndex >= 0 ? rows[savedIndex] : null;

  return (
    <ErpShell
      title="Welfare Disbursements"
      subtitle="Bank-portal membership list import, beneficiary/receipt references, workflow (Draft → Approved → Paid) and CPV/BPV posting"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setImportOpen(true)}
            title="Upload the bank portal payment list (membership no. only is enough)"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" /> Import payment list
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
          >
            <Plus className="w-4 h-4" /> New Disbursement Batch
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
            pdfColumns={exportCols}
            printColumns={exportCols}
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
            <div className="p-8 text-center text-sm text-slate-500">
              Loading disbursement batches...
            </div>
          ) : rows.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No disbursement batches yet — import the bank payment list to start.
            </div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Batch No</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Beneficiaries</th>
                    <th className="px-4 py-3">Workflow Trail</th>
                    <th className="px-4 py-3">Voucher</th>
                    <th className="px-4 py-3 text-right">Total (PKR)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Workflow &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((b) => (
                    <tr key={b.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3 font-bold text-emerald-900">{b.batchNo}</td>
                      <td className="px-4 py-3 font-semibold">{b.title}</td>
                      <td className="px-4 py-3">{b.batchDate}</td>
                      <td className="px-4 py-3">
                        {b.lines?.length ?? 0}
                        <span className="block text-[10px] text-slate-500">
                          {b.programName || "General"}
                        </span>
                      </td>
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
                          <button
                            onClick={() => void openViewBatch(b)}
                            title="View batch & beneficiaries"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {b.status !== "paid" && b.status !== "cancelled" && (
                            <button
                              onClick={() => openEdit(b)}
                              title="Edit batch — attach donor & receipt references"
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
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
                          <ShareActions
                            phone={b.lines?.[0]?.donorPhone}
                            email={b.lines?.[0]?.donorEmail}
                            message={shareMessage(b)}
                            subject={`Disbursement ${b.batchNo} — Shauoor Welfare Society`}
                            module="disbursements"
                            recordId={b.id}
                            attachmentName={`${b.batchNo}.pdf`}
                            onEmail={() => handleEmail(b)}
                          />
                          <button
                            onClick={() => batchForPrint(b, "A4")}
                            title="Print A4"
                            className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => batchForPrint(b, "A5")}
                            title="Print A5"
                            className="px-1.5 py-1 rounded-lg text-indigo-700 hover:bg-indigo-50 text-[10px] font-bold border border-indigo-200"
                          >
                            A5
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

      {/* Create / Edit batch — full width & height so lookups never clip */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="entry-form bg-white rounded-2xl shadow-xl border border-slate-200 max-w-[96vw] xl:max-w-7xl w-full h-[94vh] flex flex-col"
          >
            <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingId
                    ? `Edit Disbursement Batch ${String(savedBatch?.batchNo ?? "")}`
                    : "New Disbursement Batch"}
                </h3>
                <p className="text-xs text-slate-500">
                  Beneficiaries can be entered by membership no., donor or receipt — the donor and
                  receipt references are attached automatically
                </p>
              </div>
              <button type="button" onClick={closeModal} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-3 space-y-2">
              {savedBatch && (
                <EntrySuccessActions
                  title={`Disbursement batch ${String(savedBatch.batchNo ?? "")}`}
                  summary={`Batch ${String(savedBatch.batchNo ?? "")} ${
                    editingId ? "updated" : "saved"
                  } · ${String(savedBatch.status ?? "draft")}`}
                  fields={[
                    { label: "Batch No", value: String(savedBatch.batchNo ?? "") },
                    { label: "Title", value: String(savedBatch.title ?? "") },
                    { label: "Date", value: String(savedBatch.batchDate ?? "") },
                    { label: "Program", value: fullSavedBatch?.programName || "-" },
                    { label: "Amount", value: formatNum(String(savedBatch.totalAmount ?? "0")) },
                    { label: "Status", value: String(savedBatch.status ?? "") },
                    { label: "Voucher No", value: String(savedBatch.voucherNo ?? "") },
                  ]}
                  onNew={() => {
                    setEditingId(null);
                    setSavedBatch(null);
                    setUnresolved([]);
                    setForm(blankForm());
                  }}
                  onClose={closeModal}
                  onPrint={fullSavedBatch ? () => batchForPrint(fullSavedBatch, "A4") : undefined}
                  onPrev={
                    nav.previous ? () => openEdit(nav.previous as BatchRow) : undefined
                  }
                  onNext={nav.next ? () => openEdit(nav.next as BatchRow) : undefined}
                  hasPrev={Boolean(nav.previous)}
                  hasNext={Boolean(nav.next)}
                  position={nav.position}
                  busy={saveMutation.isPending}
                />
              )}

              {unresolved.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  <span className="font-bold">
                    {unresolved.length} row(s) could not be linked to a donor:
                  </span>{" "}
                  {unresolved.map((u) => `${u.reference} (${u.reason})`).join("; ")}
                </div>
              )}
            </div>

            <div className="p-4 overflow-y-auto space-y-3 pb-40">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-x-4 gap-y-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Batch title *
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Monthly widow & ration stipend"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Batch date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.batchDate}
                    onChange={(e) => setForm({ ...form, batchDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Payment voucher
                  </label>
                  <select
                    value={form.voucherType}
                    onChange={(e) => setForm({ ...form, voucherType: e.target.value })}
                  >
                    <option value="CPV">CPV (cash payment)</option>
                    <option value="BPV">BPV (bank payment)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Fund / program
                  </label>
                  <LookupSelect
                    entity="costCenters"
                    value={form.costCenterId}
                    onChange={(value) => setForm({ ...form, costCenterId: value })}
                    placeholder="General welfare"
                    emptyLabel="General welfare (no cost center)"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600">Notes</label>
                  <input
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Bank portal reference / batch remark"
                  />
                </div>
              </div>

              {/* Beneficiary lines: one heading row + one single-line row per line. */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-3 py-2 border-b border-slate-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                      Beneficiary lines
                    </h4>
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      {form.lines.length} {form.lines.length === 1 ? "line" : "lines"}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      Total PKR {formatNum(formTotal)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { const newLine = blankLine(); setForm((current) => ({ ...current, lines: [...current.lines, newLine] })); }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add line
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <div className="min-w-[1300px]">
                    <div
                      className={`${LINE_GRID} gap-x-2 px-3 py-1.5 border-b border-slate-200 bg-white text-[10px] font-bold uppercase tracking-wide text-slate-500`}
                    >
                      <span>#</span>
                      <span>Membership no</span>
                      <span>Donor</span>
                      <span>Receipt ref</span>
                      <span>Month</span>
                      <span>Donee / beneficiary</span>
                      <span className="text-right">Amount (PKR)</span>
                      <span>Program / purpose</span>
                      <span>Remark</span>
                      <span />
                    </div>

                    {form.lines.map((line, idx) => {
                      const update = (patch: Partial<LineForm>) => {
                        setForm((current) => ({
                          ...current,
                          lines: current.lines.map((row) =>
                            row.clientKey === line.clientKey ? { ...row, ...patch } : row
                          ),
                        }));
                      };
                      return (
                        <div
                          key={line.clientKey}
                          className={`${LINE_GRID} gap-x-2 items-center px-3 py-1 entry-lines-row`}
                        >
                          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                            {idx + 1}
                          </span>
                          <input
                            value={line.membershipNo}
                            onChange={(e) => update({ membershipNo: e.target.value })}
                            placeholder="DNR-0101"
                            className="font-mono text-[12px]"
                          />
                          <LookupSelect
                            entity="donors"
                            value={line.donorId}
                            onChange={(value) => update({ donorId: value })}
                            placeholder="Search donor"
                            emptyLabel="Clear donor"
                          />
                          <LookupSelect
                            entity="receipts"
                            value={line.receiptId}
                            onChange={(value) => update({
                              receiptId: value, receiptNo: "", receiptDate: "", monthKey: "",
                              ...(line.receiptId && line.receiptId !== value
                                ? { paidAmount: "", doneeId: "", doneeName: "", doneeCategory: "" }
                                : {}),
                            })}
                            onSelect={async (option) => {
                              if (!option) return;
                              try {
                                const res = await fetch(`/api/donations/receipts/${option.id}`);
                                if (!res.ok) return;
                                const json = await readJson(res);
                                const receipt = json.row;
                                if (!receipt) return;
                                const months = ((receipt.distributions ?? []) as Array<{
                                  monthKey: string;
                                  monthLabel: string;
                                  amount: string;
                                  disbursedAmount: string;
                                }>).map((row) => {
                                  const amount = Number(row.amount || 0);
                                  const disbursed = Number(row.disbursedAmount || 0);
                                  return {
                                    monthKey: row.monthKey,
                                    monthLabel: row.monthLabel || row.monthKey,
                                    amount,
                                    disbursedAmount: disbursed,
                                    remaining: Number((amount - disbursed).toFixed(2)),
                                  };
                                });
                                setSchedules((current) => ({
                                  ...current,
                                  [String(option.id)]: months,
                                }));
                                const open = months.find((month) => month.remaining > 0) ?? months[0];
                                // The load is asynchronous; merge into the latest form only if
                                // this exact line still references the selected receipt.
                                setForm((current) => ({
                                  ...current,
                                  lines: current.lines.map((row) => {
                                    if (row.clientKey !== line.clientKey || row.receiptId !== String(option.id)) return row;
                                    return {
                                      ...row,
                                      receiptNo: receipt.receiptNo ?? "",
                                      receiptDate: receipt.receiptDate ?? "",
                                      donorId: receipt.donorId ? String(receipt.donorId) : row.donorId,
                                      donorName: receipt.donorName ?? "",
                                      monthKey: row.monthKey || open?.monthKey || "",
                                      paidAmount: row.paidAmount || String(open?.remaining ?? receipt.totalAmount ?? ""),
                                      doneeId: row.doneeId || (receipt.lines?.[0]?.doneeId ? String(receipt.lines[0].doneeId) : ""),
                                      doneeName: row.doneeName || receipt.lines?.[0]?.doneeName || "",
                                      doneeCategory: row.doneeCategory || receipt.lines?.[0]?.category || "",
                                    };
                                  }),
                                }));
                              } catch {
                                /* hydration is a convenience only */
                              }
                            }}
                            placeholder="Receipt no."
                            emptyLabel="No receipt reference"
                          />
                          {(() => {
                            const months = monthsFor(line.receiptId);
                            if (line.receiptId && months.length === 0) {
                              return (
                                <span className="text-[10px] text-slate-400">
                                  Loading months…
                                </span>
                              );
                            }
                            if (months.length === 0) {
                              return (
                                <span className="text-[10px] text-slate-400">
                                  Pick a receipt
                                </span>
                              );
                            }
                            const chosen =
                              months.find((month) => month.monthKey === line.monthKey) ??
                              months.find((month) => month.remaining > 0) ??
                              months[months.length - 1];
                            return (
                              <select
                                value={chosen?.monthKey ?? ""}
                                onChange={(event) => {
                                  const month = months.find(
                                    (item) => item.monthKey === event.target.value
                                  );
                                  update({
                                    monthKey: event.target.value,
                                    paidAmount:
                                      month && month.remaining > 0
                                        ? String(month.remaining)
                                        : line.paidAmount,
                                  });
                                }}
                                className="text-[11px]"
                                title="Month of the receipt's schedule this payment settles"
                              >
                                {months.map((month) => (
                                  <option key={month.monthKey} value={month.monthKey}>
                                    {month.monthLabel} · open {formatNum(month.remaining)}
                                  </option>
                                ))}
                              </select>
                            );
                          })()}
                          <LookupSelect
                            entity="donees"
                            value={line.doneeId}
                            onChange={(value) => update({ doneeId: value })}
                            placeholder="General welfare"
                            emptyLabel="General welfare"
                          />
                          <input
                            type="number"
                            required
                            min={1}
                            step="0.01"
                            value={line.paidAmount}
                            onChange={(e) => update({ paidAmount: e.target.value })}
                            placeholder="0.00"
                            className="font-mono text-right text-[12px]"
                          />
                          <input
                            value={line.programName}
                            onChange={(e) => update({ programName: e.target.value })}
                            placeholder="Optional"
                            className="text-[12px]"
                          />
                          <input
                            value={line.remarks}
                            onChange={(e) => update({ remarks: e.target.value })}
                            placeholder="Optional"
                            className="text-[12px]"
                          />
                          <div className="text-right">
                            {form.lines.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((current) => ({
                                    ...current,
                                    lines: current.lines.filter((row) => row.clientKey !== line.clientKey),
                                  }))
                                }
                                className="p-1 rounded text-rose-600 hover:bg-rose-50"
                                title="Remove line"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {form.lines.length === 0 && (
                      <div className="px-3 py-5 text-center text-xs text-slate-500">
                        No beneficiary lines yet — use “Add line” to start.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2 bg-slate-50 rounded-b-2xl">
              <div className="text-xs font-semibold text-slate-600">
                Total: PKR {formatNum(formTotal)}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending || loadingDetail}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 disabled:opacity-60"
                >
                  {saveMutation.isPending || loadingDetail ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {editingId ? "Save changes" : "Save batch"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* View batch */}
      {viewBatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-[96vw] xl:max-w-6xl w-full h-[90vh] flex flex-col">
            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="font-bold text-slate-900">
                  {viewBatch.batchNo} — {viewBatch.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {viewBatch.batchDate} · {viewBatch.lines?.length ?? 0} beneficiar
                  {(viewBatch.lines?.length ?? 0) === 1 ? "y" : "ies"} · PKR{" "}
                  {formatNum(viewBatch.totalAmount)} · Voucher {viewBatch.voucherNo || "not posted"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-200 overflow-hidden">
                  <button
                    onClick={() => viewBatchPrevious && void openViewBatch(viewBatchPrevious)}
                    disabled={!viewBatchPrevious}
                    title="Previous batch"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 text-[10px] font-semibold text-slate-500">
                    {viewBatchIndex >= 0 ? `${viewBatchIndex + 1} / ${rows.length}` : "-"}
                  </span>
                  <button
                    onClick={() => viewBatchNext && void openViewBatch(viewBatchNext)}
                    disabled={!viewBatchNext}
                    title="Next batch"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                {viewBatch.status !== "paid" && viewBatch.status !== "cancelled" && (
                  <button
                    onClick={() => {
                      const target = viewBatch;
                      setViewBatch(null);
                      if (target) void openEdit(target);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-white text-emerald-800 text-xs font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                <ShareActions
                  phone={viewBatch.lines?.[0]?.donorPhone}
                  email={viewBatch.lines?.[0]?.donorEmail}
                  message={shareMessage(viewBatch)}
                  subject={`Disbursement ${viewBatch.batchNo} — Shauoor Welfare Society`}
                  module="disbursements"
                  recordId={viewBatch.id}
                  attachmentName={`${viewBatch.batchNo}.pdf`}
                  onEmail={() => handleEmail(viewBatch)}
                  withLabels
                />
                <button
                  onClick={() => batchForPrint(viewBatch, "A4")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> A4
                </button>
                <button
                  onClick={() => batchForPrint(viewBatch, "A5")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> A5
                </button>
                <button
                  onClick={() => setViewBatch(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto text-xs">
              <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left">#</th>
                    <th className="px-3 py-2 text-left">Donor</th>
                    <th className="px-3 py-2 text-left">Receipt Ref</th>
                    <th className="px-3 py-2 text-left">Donee</th>
                    <th className="px-3 py-2 text-left">Program</th>
                    <th className="px-3 py-2 text-right">Paid (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(viewBatch.lines || []).map((line, index) => (
                    <tr key={line.id}>
                      <td className="px-3 py-2 text-slate-500">{index + 1}</td>
                      <td className="px-3 py-2 font-semibold">
                        {line.donorName || "—"}
                        {line.donorMembershipNo ? (
                          <span className="block text-[10px] text-slate-500">
                            {line.donorMembershipNo}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 font-mono">
                        {line.receiptNo || "—"}
                        {line.receiptDate ? (
                          <span className="block text-[10px] text-slate-500">{line.receiptDate}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">{line.doneeName || "General welfare"}</td>
                      <td className="px-3 py-2">{line.programName || "-"}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold">
                        {formatNum(line.paidAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {viewBatch.notes ? (
                <p className="mt-3 text-slate-600">
                  <span className="font-semibold">Notes:</span> {viewBatch.notes}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bank portal payment list"
        templateColumns={[
          { key: "externalRef", label: "Unique bank batch reference (same for all rows; needed for auto-post)" },
          { key: "membershipNo", label: "Membership No (enough on its own)" },
          { key: "receiptNo", label: "Receipt No (optional reference)" },
          { key: "paidAmount", label: "Paid Amount (defaults to receipt total)" },
          { key: "programName", label: "Program / Purpose" },
          { key: "remarks", label: "Remarks" },
          { key: "instrumentNo", label: "Instrument / Bank Ref" },
          { key: "instrumentDate", label: "Instrument Date (YYYY-MM-DD)" },
          { key: "donorId", label: "Donor ID (alternative to membership no)" },
          { key: "cnic", label: "CNIC (alternative to membership no)" },
        ]}
        sampleRow={{
          membershipNo: "DNR-0101",
          receiptNo: "",
          paidAmount: 5000,
          externalRef:"EXAMPLE-BANK-BATCH",
          programName: "Monthly stipend",
          remarks: "Bank portal 25-Dec",
        }}
        hint="Membership numbers are matched to donors and their receipts; each line settles the open month of that receipt's schedule"
        extraOption={{
          key: "postVoucher",
          label: "Post the payment voucher and mark the batch Paid.",
          description:
            "Provide a unique bank batch reference if the file lists money already paid out, so the batch is completed on import and each receipt's month-wise released amount is updated. Untick to import a draft batch and pay it later from the list.",
          defaultChecked: true,
        }}
        onUpload={async (importRows, options) => {
          const res = await fetch("/api/donations/disbursements", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              importRows,
              title: `Bank portal payment ${today}`,
              batchDate: today,
              notes: "Imported from bank portal membership list",
              postVoucher: options.postVoucher !== false,
            }),
          });
          const json = await readJson(res);
          if (!res.ok) throw new Error(json.error || "Import failed");
          refreshList();
          const status = String(json.row?.status || "");
          const posted =
            status === "paid"
              ? json.voucherNo
                ? ` · paid, voucher ${json.voucherNo} posted`
                : " · paid"
              : " · saved as draft";
          toast(
            `Created ${json.row.batchNo} with ${json.count} beneficiary line(s)${posted}` +
              (json.unresolved?.length ? ` · ${json.unresolved.length} unmatched` : "")
          );
          if (json.warning) toast(json.warning, "error");
        }}
      />

      <VoucherViewDialog voucherId={viewVoucherId} onClose={() => setViewVoucherId(null)} />
    </ErpShell>
  );
}
