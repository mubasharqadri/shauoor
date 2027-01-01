"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import ImportModal from "@/components/ImportModal";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import ShareActions from "@/components/ShareActions";
import { useToast } from "@/components/Providers";
import {
  exportPDF,
  formatNum,
  printReceiptA4,
  reservePrintWindow,
  printThermal,
} from "@/lib/exports";
import { useListQuery } from "@/hooks/use-list-query";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Printer,
  Upload,
  Ban,
  Trash2,
  X,
  Check,
  Receipt as ReceiptIcon,
  CalendarRange,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { readJson } from "@/lib/http";

interface ReceiptLineRow {
  id: number;
  doneeId: number | null;
  doneeName: string;
  guardianName: string;
  category: string;
  amount: string;
  fromDate: string;
  toDate: string;
  remarks: string;
}

interface ReceiptRow {
  id: number;
  receiptNo: string;
  receiptDate: string;
  donationDate: string;
  donorId: number;
  donorName: string;
  donorPhone: string;
  donorEmail: string;
  restrictFund: boolean;
  costCenterId: number | null;
  fundName: string;
  instrumentNo: string;
  instrumentDate: string;
  voucherType: string;
  voucherId: number | null;
  voucherNo: string;
  totalAmount: string;
  purpose: string;
  adminSharePercent: string;
  adminShareAmount: string;
  programAmount: string;
  remarks: string;
  status: string;
  lines: ReceiptLineRow[];
  distributions: Array<{
    id: number;
    receiptLineId?: number;
    monthKey: string;
    monthLabel: string;
    doneeName: string;
    amount: string;
    disbursedAmount?: string;
  }>;
}

interface ReceiptMonthForm {
  monthKey: string;
  amount: string;
}

interface ReceiptLineForm {
  doneeId: string;
  category: string;
  amount: string;
  fromDate: string;
  toDate: string;
  remarks: string;
  /**
   * Operator-edited month amounts. `null` means “split equally across the
   * period” — the behaviour every receipt had before the schedule was editable.
   */
  months: ReceiptMonthForm[] | null;
}

interface ReceiptForm {
  receiptNo: string;
  receiptDate: string;
  donationDate: string;
  donorId: string;
  restrictFund: boolean;
  costCenterId: string;
  instrumentNo: string;
  instrumentDate: string;
  voucherType: string;
  /** `Program` (beneficiary support) or `NGO Operations` (core running costs). */
  purpose: "Program" | "NGO Operations";
  /** Share of the donation kept for the NGO's own running costs. */
  adminSharePercent: string;
  /** Header amount for a core-funding receipt (it has no beneficiary lines). */
  amount: string;
  remarks: string;
  lines: ReceiptLineForm[];
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `2026-03` → `Mar 2026`. */
function monthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  return `${MONTH_NAMES[Number(match[2]) - 1] ?? match[2]} ${match[1]}`;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Equal split of an amount over the months of a period — the same rule the
 * server applies (floor to the cent per month, the remainder on the last month),
 * so what the operator sees is exactly what will be stored.
 */
function periodMonths(fromDate: string, toDate: string): string[] {
  const from = new Date(fromDate);
  const to = new Date(toDate);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return [];

  const months: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  const last = new Date(to.getFullYear(), to.getMonth(), 1);
  while (cursor <= last && months.length < 60) {
    months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`);
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return months;
}

function equalMonths(amount: number, fromDate: string, toDate: string): ReceiptMonthForm[] {
  const total = round2(Math.max(0, Number(amount) || 0));
  const months = periodMonths(fromDate, toDate);
  if (total <= 0 || months.length === 0) return [];

  const per = Math.floor((total * 100) / months.length) / 100;
  return months.map((monthKey, index) => ({
    monthKey,
    amount: (
      index === months.length - 1 ? round2(total - per * (months.length - 1)) : per
    ).toFixed(2),
  }));
}

/** Month rows the form currently shows for a line (auto split unless edited). */
function lineMonths(line: ReceiptLineForm, netAmount: number): ReceiptMonthForm[] {
  if (line.months && line.months.length > 0) return line.months;
  return equalMonths(netAmount, line.fromDate, line.toDate);
}

/** 1st day of the running month — the default support period. */
function monthStart(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Last day of the running month. */
function monthEnd(): string {
  const now = new Date();
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(
    last.getDate()
  ).padStart(2, "0")}`;
}

export default function DonationReceiptsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState<Record<string, unknown> | null>(null);
  const [voucherWarning, setVoucherWarning] = useState("");
  const [viewReceipt, setViewReceipt] = useState<ReceiptRow | null>(null);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  const blankForm = (): ReceiptForm => ({
    receiptNo: "",
    receiptDate: today,
    donationDate: today,
    donorId: "",
    restrictFund: true,
    costCenterId: "",
    instrumentNo: "",
    instrumentDate: today,
    voucherType: "BRV",
    purpose: "Program",
    adminSharePercent: "0",
    amount: "",
    remarks: "",
    lines: [
      {
        doneeId: "",
        category: "General Relief",
        amount: "",
        fromDate: monthStart(),
        toDate: monthEnd(),
        remarks: "",
        months: null,
      },
    ],
  });

  const [form, setForm] = useState<ReceiptForm>(blankForm);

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
      const url = editingId
        ? `/api/donations/receipts/${editingId}`
        : "/api/donations/receipts";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to save receipt");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      qc.invalidateQueries({ queryKey: ["vouchers"] });
      const warning = String(json.warning || "");
      setVoucherWarning(warning);
      setSavedReceipt((json?.row as Record<string, unknown>) ?? { ...form });
      if (json?.row?.id) setEditingId(Number(json.row.id));
      toast(
        `${editingId ? "Receipt updated" : `Receipt ${json.row?.receiptNo ?? ""} saved`}${
          warning ? " — voucher pending" : ` & voucher ${json.row?.voucherNo ?? ""} posted`
        }`,
        warning ? "error" : undefined
      );
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const repostVoucher = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/donations/receipts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "repost-voucher" }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Voucher could not be posted");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      setVoucherWarning("");
      setSavedReceipt((json?.row as Record<string, unknown>) ?? savedReceipt);
      toast(`Voucher ${json.row?.voucherNo ?? ""} posted`);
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

  const openCreate = () => {
    setEditingId(null);
    setSavedReceipt(null);
    setVoucherWarning("");
    setForm(blankForm());
    setModalOpen(true);
  };

  /** Loads a receipt with its lines so it can be edited in the same dialog. */
  const openEdit = async (row: ReceiptRow) => {
    setEditingId(row.id);
    setSavedReceipt(null);
    setVoucherWarning("");
    setModalOpen(true);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/donations/receipts/${row.id}`);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Could not load the receipt");
      const receipt = json.row as ReceiptRow;
      setForm({
        receiptNo: receipt.receiptNo,
        receiptDate: receipt.receiptDate,
        donationDate: receipt.donationDate,
        donorId: String(receipt.donorId ?? ""),
        restrictFund: Boolean(receipt.restrictFund),
        costCenterId: receipt.costCenterId ? String(receipt.costCenterId) : "",
        instrumentNo: receipt.instrumentNo || "",
        instrumentDate: receipt.instrumentDate || today,
        voucherType: receipt.voucherType || "BRV",
        purpose:
          receipt.purpose === "NGO Operations" ? "NGO Operations" : "Program",
        adminSharePercent: String(Number(receipt.adminSharePercent ?? 0)),
        amount: String(receipt.totalAmount ?? ""),
        remarks: receipt.remarks || "",
        lines:
          receipt.lines.length > 0
            ? receipt.lines.map((line) => ({
                doneeId: line.doneeId ? String(line.doneeId) : "",
                category: line.category || "General Relief",
                amount: String(line.amount ?? ""),
                fromDate: line.fromDate,
                toDate: line.toDate,
                remarks: line.remarks || "",
                // The stored schedule becomes editable (and visible) as-is, so an
                // uneven split is not silently equalised on the next save.
                months: (() => {
                  const rows = (receipt.distributions || [])
                    .filter((dist) => dist.receiptLineId === line.id)
                    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
                    .map((dist) => ({
                      monthKey: dist.monthKey,
                      amount: String(Number(dist.amount ?? 0).toFixed(2)),
                    }));
                  return rows.length > 0 ? rows : null;
                })(),
              }))
            : receipt.purpose === "NGO Operations"
              ? []
              : blankForm().lines,
      });
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setSavedReceipt(null);
    setVoucherWarning("");
  };

  /**
   * Opens the receipt detail dialog.
   *
   * The grid endpoint omits lines/distributions, so the dialog is filled from the
   * detail endpoint right away — otherwise the beneficiary table and the print
   * buttons would work with an empty receipt.
   */
  const openViewReceipt = async (r: ReceiptRow) => {
    setViewReceipt(r);
    if (r.lines && r.lines.length > 0 && r.distributions) return;
    try {
      const res = await fetch(`/api/donations/receipts/${r.id}`);
      const json = await readJson(res);
      if (res.ok && json.row) setViewReceipt({ ...r, ...(json.row as ReceiptRow) });
    } catch {
      /* keep the light row; print/export hydrate on demand */
    }
  };

  const handleEmail = async (r: ReceiptRow) => {
    const res = await fetch(`/api/donations/receipts/${r.id}/email`, { method: "POST" });
    const json = await readJson(res);
    if (res.ok) {
      toast(`Receipt PDF emailed to ${json.outbox.toEmail} (logged to outbox)`);
    } else {
      toast(json.error || "Email failed", "error");
    }
  };

  const receiptForPrint = (r: ReceiptRow) => ({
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
    purpose: r.purpose,
    adminSharePercent: Number(r.adminSharePercent || 0),
    adminShareAmount: Number(r.adminShareAmount || 0),
    programAmount: Number(r.programAmount || Number(r.totalAmount || 0)),
    lines: (r.lines || []).map((l) => ({
      doneeName: l.doneeName,
      category: l.category,
      amount: Number(l.amount),
      fromDate: l.fromDate,
      toDate: l.toDate,
      remarks: l.remarks,
    })),
    distributions: (r.distributions || []).map((d) => ({
      monthLabel: d.monthLabel || d.monthKey,
      doneeName: d.doneeName,
      amount: Number(d.amount),
      disbursedAmount: Number(d.disbursedAmount || 0),
    })),
  });

  /**
   * Prints one receipt.
   *
   * The list endpoint deliberately omits `lines` / `distributions` (they are
   * heavy), so a row coming from the grid is hydrated from
   * `/api/donations/receipts/:id` first — otherwise the printed document would
   * show an empty beneficiary table.
   */
  const handlePrintReceipt = async (r: ReceiptRow, paper: "A4" | "A5" = "A4") => {
    // Reserve the tab while the click still counts as a user gesture.
    const target = reservePrintWindow();
    let receipt = r;
    if (!receipt.lines || receipt.lines.length === 0 || !receipt.distributions) {
      try {
        const res = await fetch(`/api/donations/receipts/${r.id}`);
        const json = await readJson(res);
        if (res.ok && json.row) receipt = { ...r, ...(json.row as ReceiptRow) };
        else if (!res.ok) toast(json.error || "Could not load the receipt lines.", "error");
      } catch {
        target?.close();
        toast("Could not load the receipt lines. Check the connection and try again.", "error");
        return;
      }
    }
    printReceiptA4(receiptForPrint(receipt), { paper, target });
  };

  const shareMessage = (r: ReceiptRow) =>
    `Assalam-o-Alaikum ${r.donorName},\n\n` +
    `Thank you for your donation of PKR ${formatNum(r.totalAmount)}.\n` +
    `Receipt No: ${r.receiptNo}\nDate: ${r.receiptDate}\n` +
    `Fund: ${r.fundName || "General Welfare"}\n\n` +
    `Shauoor Welfare Society`;

  /* View-dialog navigation: previous / next receipt within the current page. */
  const viewIndex = viewReceipt ? rows.findIndex((row) => row.id === viewReceipt.id) : -1;
  const viewPrevious = viewIndex > 0 ? rows[viewIndex - 1] : null;
  const viewNext =
    viewIndex >= 0 && viewIndex < rows.length - 1 ? rows[viewIndex + 1] : null;

  // Excel keeps every column; PDF / print only the ones a reader needs.
  const exportCols = [
    { key: "receiptNo", label: "Receipt No" },
    { key: "receiptDate", label: "Date" },
    { key: "donationDate", label: "Donation Date" },
    { key: "donorName", label: "Donor" },
    { key: "donorPhone", label: "Phone" },
    { key: "fundName", label: "Fund" },
    { key: "purpose", label: "Purpose" },
    { key: "adminSharePercent", label: "NGO Share %" },
    { key: "adminShareAmount", label: "NGO Share (PKR)" },
    { key: "programAmount", label: "To Beneficiaries (PKR)" },
    { key: "voucherNo", label: "Voucher" },
    { key: "instrumentNo", label: "Instrument" },
    { key: "totalAmount", label: "Amount (PKR)" },
    { key: "status", label: "Status" },
  ];

  const printCols = [
    { key: "receiptNo", label: "Receipt No" },
    { key: "receiptDate", label: "Date" },
    { key: "donorName", label: "Donor" },
    { key: "purpose", label: "Purpose" },
    { key: "fundName", label: "Fund" },
    { key: "totalAmount", label: "Amount (PKR)" },
    { key: "status", label: "Status" },
  ];

  /** Gross money received: sum of the lines, or the header amount for core funding. */
  const totalAmount = useMemo(() => {
    if (form.purpose === "NGO Operations") return Number(form.amount || 0);
    return round2(form.lines.reduce((sum, line) => sum + Number(line.amount || 0), 0));
  }, [form.lines, form.purpose, form.amount]);

  const adminPercent = Math.min(
    100,
    Math.max(0, Number(form.adminSharePercent || 0) || 0)
  );
  const adminShareAmount =
    form.purpose === "NGO Operations" ? totalAmount : round2((totalAmount * adminPercent) / 100);
  const programAmount =
    form.purpose === "NGO Operations" ? 0 : round2(totalAmount - adminShareAmount);

  /** Money of a line that is actually released to beneficiaries. */
  const netLineAmount = (amount: number) =>
    form.purpose === "NGO Operations"
      ? 0
      : round2((amount * (100 - adminPercent)) / 100);

  /**
   * Month schedule mismatches block the save: every line's month amounts must add
   * up to the money that line releases, otherwise the schedule would silently
   * disagree with the receipt.
   */
  const scheduleIssues = useMemo(() => {
    if (form.purpose === "NGO Operations") return [] as string[];
    const issues: string[] = [];
    form.lines.forEach((line, index) => {
      if (!line.months || line.months.length === 0) return;
      const net = round2((Number(line.amount || 0) * (100 - adminPercent)) / 100);
      const scheduled = round2(
        line.months.reduce((sum, month) => sum + Number(month.amount || 0), 0)
      );
      if (Math.abs(scheduled - net) > 0.009) {
        issues.push(
          `Line ${index + 1}: the month amounts add up to PKR ${formatNum(
            scheduled
          )} but the line releases PKR ${formatNum(net)}.`
        );
      }
    });
    return issues;
  }, [form.lines, form.purpose, adminPercent]);

  const formError =
    scheduleIssues[0] ||
    (form.purpose === "Program" && form.lines.length === 0
      ? "Add at least one beneficiary line, or switch the purpose to NGO operations."
      : form.purpose === "Program" && adminPercent >= 100
        ? "The NGO share cannot be 100% on a programme donation — use the NGO operations purpose."
        : "");

  const [openSchedule, setOpenSchedule] = useState<Record<number, boolean>>({});

  const savedIndex = savedReceipt
    ? rows.findIndex((row) => row.id === Number(savedReceipt.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };
  const fullSavedReceipt = savedIndex >= 0 ? rows[savedIndex] : null;

  return (
    <ErpShell
      title="Donation Receipts"
      subtitle="Master-detail receipts with month-wise auto-distribution, editing, CSV import, share & A4/A5 printing"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" /> Import CSV
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Receipt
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
              placeholder="Search receipt no, donor, voucher..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <ExportButtons
            title="Donation Receipts"
            filename="donation-receipts"
            table="donationReceipts"
            columns={exportCols}
            pdfColumns={printCols}
            printColumns={printCols}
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
                    <th className="px-4 py-3">Purpose</th>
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
                      <td className="px-4 py-3 font-semibold">
                        {r.donorName}
                        {r.donorPhone ? (
                          <span className="block text-[10px] text-slate-500">{r.donorPhone}</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">{r.fundName || "General"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            r.purpose === "NGO Operations"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-50 text-emerald-800"
                          }`}
                          title={
                            r.purpose === "NGO Operations"
                              ? "Core funding for running the NGO"
                              : `Beneficiary support${Number(r.adminSharePercent || 0) > 0 ? ` · NGO share ${Number(r.adminSharePercent)}%` : ""}`
                          }
                        >
                          {r.purpose === "NGO Operations" ? "NGO operations" : "Program"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {r.voucherId ? (
                          <button
                            onClick={() => setViewVoucherId(r.voucherId)}
                            className="font-mono font-semibold text-emerald-800 underline"
                          >
                            {r.voucherNo}
                          </button>
                        ) : (
                          <span className="text-amber-700 font-semibold">not posted</span>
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
                            onClick={() => void openViewReceipt(r)}
                            title="View receipt & monthly distribution"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEdit(r)}
                            title="Edit receipt"
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <ShareActions
                            phone={r.donorPhone}
                            email={r.donorEmail}
                            message={shareMessage(r)}
                            subject={`Receipt ${r.receiptNo} — Shauoor Welfare Society`}
                            module="receipts"
                            recordId={r.id}
                            attachmentName={`${r.receiptNo}.pdf`}
                            onEmail={() => handleEmail(r)}
                          />
                          <button
                            onClick={() => handlePrintReceipt(r, "A4")}
                            title="Print A4 receipt"
                            className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handlePrintReceipt(r, "A5")}
                            title="Print A5 receipt"
                            className="px-1.5 py-1 rounded-lg text-indigo-700 hover:bg-indigo-50 text-[10px] font-bold border border-indigo-200"
                          >
                            A5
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
                          {r.status === "active" && (
                            <button
                              onClick={() => cancelMutation.mutate(r.id)}
                              title="Cancel receipt"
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

      {/* Create / Edit Receipt — wide & tall so every dropdown stays reachable */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (formError) {
                toast(formError, "error");
                return;
              }
              createMutation.mutate();
            }}
            className="entry-form bg-white rounded-2xl shadow-xl border border-slate-200 max-w-[96vw] xl:max-w-7xl w-full h-[94vh] flex flex-col"
          >
            <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingId ? `Edit Donation Receipt ${form.receiptNo}` : "New Donation Receipt"}
                </h3>
                <p className="text-xs text-slate-500">
                  Period defaults to the whole running month — change it to any range you need
                </p>
              </div>
              <button type="button" onClick={closeModal} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-3 space-y-2">
              {voucherWarning && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="w-4 h-4" /> {voucherWarning}
                  </span>
                  {savedReceipt?.id ? (
                    <button
                      type="button"
                      onClick={() => repostVoucher.mutate(Number(savedReceipt.id))}
                      disabled={repostVoucher.isPending}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-60"
                    >
                      {repostVoucher.isPending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Check className="w-3 h-3" />
                      )}
                      Post voucher
                    </button>
                  ) : null}
                </div>
              )}

              {savedReceipt && (
                <EntrySuccessActions
                  title={`Receipt ${String(savedReceipt.receiptNo ?? "")}`}
                  summary={`Receipt ${String(savedReceipt.receiptNo ?? "")} ${
                    editingId ? "updated" : "saved"
                  }${savedReceipt.voucherNo ? ` · voucher ${String(savedReceipt.voucherNo)}` : ""}`}
                  fields={[
                    { label: "Receipt No", value: String(savedReceipt.receiptNo ?? "") },
                    { label: "Receipt Date", value: String(savedReceipt.receiptDate ?? "") },
                    { label: "Donation Date", value: String(savedReceipt.donationDate ?? "") },
                    { label: "Donor", value: fullSavedReceipt?.donorName || "-" },
                    { label: "Amount", value: formatNum(String(savedReceipt.totalAmount ?? "0")) },
                    { label: "Voucher No", value: String(savedReceipt.voucherNo ?? "") },
                    { label: "Status", value: String(savedReceipt.status ?? "active") },
                  ]}
                  onNew={() => {
                    setEditingId(null);
                    setSavedReceipt(null);
                    setVoucherWarning("");
                    setForm(blankForm());
                  }}
                  onClose={closeModal}
                  onPrint={
                    fullSavedReceipt
                      ? () => handlePrintReceipt(fullSavedReceipt, "A4")
                      : undefined
                  }
                  onPrev={
                    nav.previous ? () => openEdit(nav.previous as ReceiptRow) : undefined
                  }
                  onNext={nav.next ? () => openEdit(nav.next as ReceiptRow) : undefined}
                  hasPrev={Boolean(nav.previous)}
                  hasNext={Boolean(nav.next)}
                  position={nav.position}
                  busy={createMutation.isPending}
                />
              )}
            </div>

            <div className="p-4 overflow-y-auto space-y-3 pb-40">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-x-4 gap-y-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600">Donor *</label>
                  <LookupSelect
                    entity="donors"
                    required
                    value={form.donorId}
                    onChange={(value) => setForm({ ...form, donorId: value })}
                    placeholder="Select donor..."
                    emptyLabel="Clear donor"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Receipt Date *</label>
                  <input
                    type="date"
                    required
                    value={form.receiptDate}
                    onChange={(e) => setForm({ ...form, receiptDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Donation Date</label>
                  <input
                    type="date"
                    value={form.donationDate}
                    onChange={(e) => setForm({ ...form, donationDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Voucher Type</label>
                  <select
                    value={form.voucherType}
                    onChange={(e) => setForm({ ...form, voucherType: e.target.value })}
                  >
                    <option value="BRV">BRV (Bank receipt)</option>
                    <option value="CRV">CRV (Cash receipt)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Fund / Cost Center</label>
                  <LookupSelect
                    entity="costCenters"
                    value={form.costCenterId}
                    onChange={(value) => setForm({ ...form, costCenterId: value })}
                    placeholder="General fund"
                    emptyLabel="General fund (no cost center)"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Instrument / Cheque No</label>
                  <input
                    value={form.instrumentNo}
                    onChange={(e) => setForm({ ...form, instrumentNo: e.target.value })}
                    placeholder="Cheque / online ref"
                  />
                </div>
                <label className="flex items-center gap-2 pt-3 text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.restrictFund}
                    onChange={(e) => setForm({ ...form, restrictFund: e.target.checked })}
                  />
                  Restrict use in fund
                </label>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Purpose</label>
                  <select
                    value={form.purpose}
                    onChange={(e) => {
                      const nextPurpose = e.target.value as ReceiptForm["purpose"];
                      const lineTotal = round2(
                        form.lines.reduce((sum, line) => sum + Number(line.amount || 0), 0)
                      );
                      setForm({
                        ...form,
                        purpose: nextPurpose,
                        // Core funding has no share field and keeps its own amount;
                        // a programme receipt cannot carry a 100% share.
                        adminSharePercent:
                          nextPurpose === "Program" && Number(form.adminSharePercent || 0) >= 100
                            ? "0"
                            : form.adminSharePercent,
                        amount:
                          nextPurpose === "NGO Operations" && !form.amount
                            ? lineTotal
                              ? String(lineTotal)
                              : ""
                            : form.amount,
                      });
                    }}
                  >
                    <option value="Program">Program — beneficiary support</option>
                    <option value="NGO Operations">NGO operations — running costs</option>
                  </select>
                </div>
                {form.purpose === "NGO Operations" ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Donation amount (PKR) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      step="0.01"
                      value={form.amount}
                      onChange={(e) => setForm({ ...form, amount: e.target.value })}
                      className="font-mono text-right"
                      placeholder="0.00"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      NGO share (% of donation)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={99.99}
                      step="0.01"
                      value={form.adminSharePercent}
                      onChange={(e) =>
                        setForm({ ...form, adminSharePercent: e.target.value })
                      }
                      className="font-mono text-right"
                      placeholder="0"
                    />
                  </div>
                )}
              </div>

              {/* Money split: what the donor gave, what the NGO keeps, what reaches beneficiaries */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div>
                  <div className="text-slate-500 font-semibold uppercase tracking-wide text-[10px]">
                    Donation
                  </div>
                  <div className="font-mono font-bold text-emerald-900">
                    PKR {formatNum(totalAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold uppercase tracking-wide text-[10px]">
                    NGO operations
                    {form.purpose === "Program" ? ` (${adminPercent}%)` : ""}
                  </div>
                  <div className="font-mono font-bold text-amber-800">
                    PKR {formatNum(adminShareAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold uppercase tracking-wide text-[10px]">
                    To beneficiaries
                  </div>
                  <div className="font-mono font-bold text-emerald-900">
                    PKR {formatNum(programAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold uppercase tracking-wide text-[10px]">
                    Months covered
                  </div>
                  <div className="font-semibold text-slate-800">
                    {form.purpose === "NGO Operations"
                      ? "—"
                      : form.lines.reduce(
                          (count, line) => count + periodMonths(line.fromDate, line.toDate).length,
                          0
                        ) || 0}
                  </div>
                </div>
              </div>

              {form.purpose === "NGO Operations" && (
                <p className="text-[11px] text-slate-600">
                  Core funding: this money pays the society&apos;s own running costs (salaries,
                  rent, utilities) and is <b>not</b> released to a beneficiary, so it needs no
                  month-wise schedule.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Remarks</label>
                  <input
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    placeholder="Any note printed on the receipt"
                  />
                </div>
                <div className="flex items-end justify-end text-xs font-semibold text-emerald-900">
                  {form.purpose === "NGO Operations"
                    ? `Core funding · PKR ${formatNum(totalAmount)}`
                    : `${form.lines.length} line(s) · Total PKR ${formatNum(totalAmount)}`}
                </div>
              </div>

              {/* Detail lines (beneficiary support only) */}
              {form.purpose === "Program" ? (
              <div>
                <div className="flex justify-between items-center border-b border-slate-200 pb-1">
                  <h4 className="text-xs font-bold uppercase text-emerald-800">
                    Beneficiary lines · month-wise release schedule (editable)
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        lines: [
                          ...form.lines,
                          {
                            doneeId: "",
                            category: "General Relief",
                            amount: "",
                            fromDate: monthStart(),
                            toDate: monthEnd(),
                            remarks: "",
                            months: null,
                          },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    + Add line
                  </button>
                </div>

                {form.lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-x-2 gap-y-1 items-end entry-lines-row py-1"
                  >
                    <div className="col-span-12 sm:col-span-4">
                      <label className="block text-[10px] font-semibold text-slate-500">Donee</label>
                      <LookupSelect
                        entity="donees"
                        value={line.doneeId}
                        onChange={(value) => {
                          const updated = [...form.lines];
                          updated[idx] = { ...updated[idx], doneeId: value };
                          setForm({ ...form, lines: updated });
                        }}
                        placeholder="General welfare"
                        emptyLabel="General welfare (no specific donee)"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">Category</label>
                      <input
                        value={line.category}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx] = { ...updated[idx], category: e.target.value };
                          setForm({ ...form, lines: updated });
                        }}
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">Amount *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        step="0.01"
                        value={line.amount}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx] = {
                            ...updated[idx],
                            amount: e.target.value,
                            months: null,
                          };
                          setForm({ ...form, lines: updated });
                        }}
                        className="font-mono text-right"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">From</label>
                      <input
                        type="date"
                        value={line.fromDate}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx] = {
                            ...updated[idx],
                            fromDate: e.target.value,
                            months: null,
                          };
                          setForm({ ...form, lines: updated });
                        }}
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">To</label>
                      <input
                        type="date"
                        value={line.toDate}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx] = {
                            ...updated[idx],
                            toDate: e.target.value,
                            months: null,
                          };
                          setForm({ ...form, lines: updated });
                        }}
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 text-right">
                      {form.lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              lines: form.lines.filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1 text-rose-600"
                          title="Remove line"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="col-span-12 sm:col-span-9">
                      <input
                        value={line.remarks}
                        onChange={(e) => {
                          const updated = [...form.lines];
                          updated[idx] = { ...updated[idx], remarks: e.target.value };
                          setForm({ ...form, lines: updated });
                        }}
                        placeholder="Line remark (optional)"
                        className="text-[11px]"
                      />
                    </div>

                    {/* Month-wise release schedule: auto equal split, editable per month */}
                    {form.purpose === "Program" ? (
                      <div className="col-span-12 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5">
                        {(() => {
                          const net = netLineAmount(Number(line.amount || 0));
                          const months = lineMonths(line, net);
                          const scheduled = round2(
                            months.reduce((sum, month) => sum + Number(month.amount || 0), 0)
                          );
                          const diff = round2(net - scheduled);
                          const open = openSchedule[idx] ?? false;
                          const isEdited = (line.months?.length ?? 0) > 0;

                          if (months.length === 0) {
                            return (
                              <p className="text-[10px] text-slate-500">
                                Enter an amount and a support period to see the month-wise release.
                              </p>
                            );
                          }

                          return (
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenSchedule({ ...openSchedule, [idx]: !open })
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800 hover:underline"
                                >
                                  <CalendarRange className="w-3 h-3" />
                                  {months.length} month{months.length === 1 ? "" : "s"} ·
                                  {months[0] ? ` ${monthLabel(months[0].monthKey)}` : ""} →
                                  {months[months.length - 1]
                                    ? ` ${monthLabel(months[months.length - 1].monthKey)}`
                                    : ""}
                                  {open ? " ▴" : " ▾"}
                                </button>
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                    isEdited
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-emerald-100 text-emerald-800"
                                  }`}
                                >
                                  {isEdited ? "manually split" : "auto equal split"}
                                </span>
                                <span className="text-[10px] text-slate-600">
                                  releases PKR {formatNum(net)} over {months.length} month
                                  {months.length === 1 ? "" : "s"}
                                </span>
                                {isEdited ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = [...form.lines];
                                      updated[idx] = { ...updated[idx], months: null };
                                      setForm({ ...form, lines: updated });
                                    }}
                                    className="text-[10px] font-semibold text-emerald-800 hover:underline"
                                  >
                                    Reset to equal split
                                  </button>
                                ) : null}
                                {Math.abs(diff) > 0.009 ? (
                                  <span className="text-[10px] font-bold text-rose-700">
                                    Month total PKR {formatNum(scheduled)} — off by PKR{" "}
                                    {formatNum(Math.abs(diff))}
                                  </span>
                                ) : null}
                              </div>

                              {open ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
                                  {months.map((month, monthIndex) => (
                                    <label key={month.monthKey} className="block">
                                      <span className="block text-[9px] font-semibold text-slate-500">
                                        {monthLabel(month.monthKey)}
                                      </span>
                                      <input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={month.amount}
                                        onChange={(event) => {
                                          const next = months.map((item) => ({ ...item }));
                                          next[monthIndex] = {
                                            monthKey: month.monthKey,
                                            amount: event.target.value,
                                          };
                                          const updated = [...form.lines];
                                          updated[idx] = { ...updated[idx], months: next };
                                          setForm({ ...form, lines: updated });
                                        }}
                                        className="h-7 text-[11px] font-mono text-right"
                                      />
                                    </label>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          );
                        })()}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              ) : null}
            </div>

            <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2 bg-slate-50 rounded-b-2xl">
              <div className="text-xs font-semibold text-slate-600">
                {formError ? (
                  <span className="text-rose-700">{formError}</span>
                ) : (
                  <>
                    Donation PKR {formatNum(totalAmount)} · to beneficiaries PKR{" "}
                    {formatNum(programAmount)} · NGO operations PKR {formatNum(adminShareAmount)}
                  </>
                )}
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
                  disabled={createMutation.isPending || loadingDetail}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 disabled:opacity-60"
                >
                  {createMutation.isPending || loadingDetail ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  {editingId ? "Save changes" : "Save receipt & post voucher"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* View receipt */}
      {viewReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-[96vw] xl:max-w-6xl w-full h-[90vh] flex flex-col">
            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="font-bold text-slate-900">Receipt {viewReceipt.receiptNo}</h3>
                <p className="text-xs text-slate-500">
                  Donor: {viewReceipt.donorName} · {viewReceipt.donorPhone || "no phone"} · Voucher:{" "}
                  {viewReceipt.voucherNo || "not posted"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-200 overflow-hidden">
                  <button
                    onClick={() => viewPrevious && void openViewReceipt(viewPrevious)}
                    disabled={!viewPrevious}
                    title="Previous receipt"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 text-[10px] font-semibold text-slate-500">
                    {viewIndex >= 0 ? `${viewIndex + 1} / ${rows.length}` : "-"}
                  </span>
                  <button
                    onClick={() => viewNext && void openViewReceipt(viewNext)}
                    disabled={!viewNext}
                    title="Next receipt"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => {
                    const target = viewReceipt;
                    setViewReceipt(null);
                    if (target) void openEdit(target);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-white text-emerald-800 text-xs font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <ShareActions
                  phone={viewReceipt.donorPhone}
                  email={viewReceipt.donorEmail}
                  message={shareMessage(viewReceipt)}
                  subject={`Receipt ${viewReceipt.receiptNo} — Shauoor Welfare Society`}
                  module="receipts"
                  recordId={viewReceipt.id}
                  attachmentName={`${viewReceipt.receiptNo}.pdf`}
                  onEmail={() => handleEmail(viewReceipt)}
                  withLabels
                />
                <button
                  onClick={() => handlePrintReceipt(viewReceipt, "A4")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> A4
                </button>
                <button
                  onClick={() => handlePrintReceipt(viewReceipt, "A5")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> A5
                </button>
                <button
                  onClick={() =>
                    exportPDF(
                      `Receipt ${viewReceipt.receiptNo}`,
                      [
                        { key: "donee", label: "Donee" },
                        { key: "category", label: "Category" },
                        { key: "period", label: "Period" },
                        { key: "amount", label: "Amount" },
                      ],
                      (viewReceipt.lines ?? []).map((line) => ({
                        donee: line.doneeName || "General Welfare",
                        category: line.category,
                        period: `${line.fromDate} → ${line.toDate}`,
                        amount: Number(line.amount || 0),
                      })),
                      "portrait"
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  PDF
                </button>
                <button onClick={() => setViewReceipt(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl p-3">
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Receipt Date</div>
                  <div className="font-semibold">{viewReceipt.receiptDate}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Donation Date</div>
                  <div className="font-semibold">{viewReceipt.donationDate}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Fund</div>
                  <div className="font-semibold">{viewReceipt.fundName || "General"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Total</div>
                  <div className="font-mono font-bold text-emerald-900">
                    PKR {formatNum(viewReceipt.totalAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Purpose</div>
                  <div className="font-semibold">
                    {viewReceipt.purpose === "NGO Operations"
                      ? "NGO operations"
                      : "Beneficiary support"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">
                    NGO share
                    {viewReceipt.purpose !== "NGO Operations" &&
                    Number(viewReceipt.adminSharePercent || 0) > 0
                      ? ` (${Number(viewReceipt.adminSharePercent)}%)`
                      : ""}
                  </div>
                  <div className="font-mono font-semibold text-amber-800">
                    PKR {formatNum(viewReceipt.adminShareAmount || 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">To beneficiaries</div>
                  <div className="font-mono font-semibold text-emerald-900">
                    PKR {formatNum(viewReceipt.programAmount || 0)}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-emerald-900 mb-2">Detail lines</h4>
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
                    {(viewReceipt.lines ?? []).map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2">{l.doneeName || "General Welfare"}</td>
                        <td className="px-3 py-2">{l.category}</td>
                        <td className="px-3 py-2">
                          {l.fromDate} → {l.toDate}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {formatNum(l.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 className="font-bold text-emerald-900 mb-2">
                  Month-wise release schedule
                </h4>
                <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left">Month</th>
                      <th className="px-3 py-2 text-left">Beneficiary</th>
                      <th className="px-3 py-2 text-right">Allocated (PKR)</th>
                      <th className="px-3 py-2 text-right">Released (PKR)</th>
                      <th className="px-3 py-2 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewReceipt.distributions.map((d) => {
                      const released = Number(d.disbursedAmount || 0);
                      const open = Number(d.amount || 0) - released;
                      return (
                        <tr key={d.id}>
                          <td className="px-3 py-2 font-semibold">
                            {d.monthLabel || monthLabel(d.monthKey)}
                          </td>
                          <td className="px-3 py-2">{d.doneeName || "General"}</td>
                          <td className="px-3 py-2 text-right font-mono">{formatNum(d.amount)}</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-800">
                            {formatNum(released)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono font-semibold ${
                              open > 0 ? "text-amber-800" : "text-slate-500"
                            }`}
                          >
                            {formatNum(open)}
                          </td>
                        </tr>
                      );
                    })}
                    {viewReceipt.distributions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-3 text-center text-slate-500">
                          {viewReceipt.purpose === "NGO Operations"
                            ? "Core funding — nothing is released to a beneficiary."
                            : "No distribution rows."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Donation Receipts"
        hint="Every row group becomes one receipt; each receipt is saved and its CRV/BRV voucher is posted automatically"
        templateColumns={[
          { key: "membershipNo", label: "Donor Membership No" },
          { key: "donorId", label: "Donor ID" },
          { key: "cnic", label: "Donor CNIC" },
          { key: "receiptNo", label: "Receipt No (required unless externalRef supplied; same value groups lines)" },
          { key: "externalRef", label: "Stable source reference (optional with Receipt No)" },
          { key: "receiptDate", label: "Receipt Date (YYYY-MM-DD)" },
          { key: "donationDate", label: "Donation Date (YYYY-MM-DD)" },
          { key: "voucherType", label: "Voucher Type (BRV/CRV)" },
          { key: "costCenterId", label: "Fund / Cost Center ID" },
          { key: "instrumentNo", label: "Instrument / Cheque No" },
          { key: "purpose", label: "Purpose (Program / NGO Operations)" },
          { key: "adminSharePercent", label: "NGO Share % of the donation" },
          { key: "doneeId", label: "Donee ID" },
          { key: "category", label: "Category" },
          { key: "amount", label: "Amount" },
          { key: "fromDate", label: "From Date (YYYY-MM-DD)" },
          { key: "toDate", label: "To Date (YYYY-MM-DD)" },
          { key: "remarks", label: "Remarks" },
        ]}
        sampleRow={{
          membershipNo: "DNR-0101",
          receiptNo: "RCP-2026-9001",
          receiptDate: today,
          donationDate: today,
          voucherType: "BRV",
          instrumentNo: "CHQ-88231",
          purpose: "Program",
          adminSharePercent: 10,
          category: "General Relief",
          amount: 5000,
          fromDate: monthStart(),
          toDate: monthEnd(),
          remarks: "Imported from bank statement",
        }}
        onUpload={async (importRows) => {
          const res = await fetch("/api/donations/receipts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ importRows }),
          });
          const json = await readJson(res);
          if (!res.ok) throw new Error(json.error || "Import failed");
          qc.invalidateQueries({ queryKey: ["list"] });
          toast(
            `Imported ${json.count} receipt(s) & posted ${json.voucherCount ?? 0} voucher(s)` +
              (json.unresolved?.length
                ? ` · ${json.unresolved.length} membership no. not found`
                : "")
          );
          if (json.warning) toast(json.warning, "error");
        }}
      />

      <VoucherViewDialog voucherId={viewVoucherId} onClose={() => setViewVoucherId(null)} />
    </ErpShell>
  );
}
