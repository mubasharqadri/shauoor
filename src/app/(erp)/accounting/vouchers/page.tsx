"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import ImportModal from "@/components/ImportModal";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import { useToast } from "@/components/Providers";
import { VOUCHER_TYPES } from "@/lib/options";
import { exportPDF, formatNum, printVoucherA4 } from "@/lib/exports";
import { useListQuery } from "@/hooks/use-list-query";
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
  Copy,
} from "lucide-react";
import { readJson } from "@/lib/http";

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

const blankLine = (): VoucherLineDraft => ({
  accountId: "",
  debit: "",
  credit: "",
  narration: "",
  partnerType: "",
  partnerId: "",
  partnerName: "",
  costCenterId: "",
  analytical: [],
});

const isBlankLine = (line: VoucherLineDraft) =>
  !line.accountId &&
  !line.debit &&
  !line.credit &&
  !line.costCenterId &&
  !line.partnerType &&
  !line.partnerId &&
  line.analytical.length === 0;

function keepFirstTwo(lines: VoucherLineDraft[]): VoucherLineDraft[] {
  const out = lines.filter((line, index) => index < 2 || !isBlankLine(line));
  while (out.length < 2) out.push(blankLine());
  return out;
}

/**
 * Line behaviour while entering a voucher:
 *  · two lines are always available (double entry),
 *  · leaving a filled line adds the next line automatically, so a third (and
 *    fourth…) line appears as soon as the previous one has content,
 *  · leaving a line empty removes it again, so skipped lines never pile up.
 */
function afterLineBlur(
  lines: VoucherLineDraft[],
  index: number
): VoucherLineDraft[] {
  const line = lines[index];
  if (!line) return keepFirstTwo(lines);
  if (isBlankLine(line)) {
    if (lines.length <= 2) return keepFirstTwo(lines);
    return keepFirstTwo(lines.filter((_, i) => i !== index));
  }
  if (index === lines.length - 1) return [...lines, blankLine()];
  return keepFirstTwo(lines);
}

/** Voucher prepared for printing / PDF export. */
interface SavedVoucher {
  id: number;
  voucherNo: string;
  voucherType: string;
  voucherDate: string;
  narration: string;
  totalDebit: number;
  totalCredit: number;
  status: string;
  lines: Array<{
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    narration: string;
    partnerName?: string;
    analyticalText?: string;
  }>;
}

interface VoucherLineRow {
  accountId?: number;
  accountCode: string;
  accountName: string;
  debit: string;
  credit: string;
  narration: string;
  partnerType?: string;
  partnerId?: number | null;
  partnerName?: string;
  costCenterId?: number | null;
  costCenterName?: string;
  analytical?: Array<{
    costCenterId?: number;
    costCenterName: string;
    percentage: string;
  }>;
}

interface VoucherListRow {
  id: number;
  voucherNo: string;
  voucherType: string;
  voucherDate: string;
  narration: string;
  totalDebit: string;
  totalCredit: string;
  status: string;
  lines: VoucherLineRow[];
}

export default function VouchersPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2>(0); // 0=closed, 1=type, 2=lines
  const [voucherType, setVoucherType] = useState("JV");
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().slice(0, 10));
  const [narration, setNarration] = useState("");
  const [lines, setLines] = useState<VoucherLineDraft[]>([blankLine(), blankLine()]);
  const [savedVoucher, setSavedVoucher] = useState<SavedVoucher | null>(null);

  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [editModal, setEditModal] = useState<{ id: number; voucherNo: string; voucherDate: string; narration: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);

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
  } = useListQuery<VoucherListRow>({
    url: "/api/accounting/vouchers",
    pageSize: 25,
  });

  const { data: accData } = useQuery<{ rows: Array<{ id: number; code: string; name: string; type: string }> }>({
    queryKey: ["accounts-mini"],
    queryFn: async () => (await fetch("/api/accounting/accounts")).json(),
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
        // Blank helper lines are never posted; only real debit/credit lines go in.
        lines: lines
          .filter((l) => l.accountId && (Number(l.debit) > 0 || Number(l.credit) > 0))
          .map((l) => ({
            accountId: Number(l.accountId),
            debit: Number(l.debit || 0),
            credit: Number(l.credit || 0),
            narration: l.narration || narration,
            partnerType: l.partnerType,
            partnerId: l.partnerId ? Number(l.partnerId) : null,
            partnerName: l.partnerName,
            costCenterId: l.costCenterId ? Number(l.costCenterId) : null,
            analytical:
              l.analytical.filter((a) => a.costCenterId).length > 0
                ? l.analytical
                    .filter((a) => a.costCenterId)
                    .map((a) => ({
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
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Posting failed");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["vouchers"] });
      toast(`Voucher ${json.row.voucherNo} posted!`);

      // Keep the entry screen open so the voucher can be printed immediately.
      const accountLabel = (id: string) => {
        const account = (accData?.rows || []).find((a) => String(a.id) === String(id));
        return { code: account?.code || "", name: account?.name || "" };
      };
      const usedLines = lines.filter(
        (line) => line.accountId && (Number(line.debit) > 0 || Number(line.credit) > 0)
      );
      setSavedVoucher({
        id: Number(json.row.id ?? 0),
        voucherNo: String(json.row.voucherNo ?? ""),
        voucherType: String(json.row.voucherType ?? voucherType),
        voucherDate: String(json.row.voucherDate ?? voucherDate),
        narration: String(json.row.narration ?? narration),
        totalDebit,
        totalCredit,
        status: String(json.row.status ?? "posted"),
        lines: usedLines.map((line) => {
          const account = accountLabel(line.accountId);
          return {
            accountCode: account.code,
            accountName: account.name,
            debit: Number(line.debit || 0),
            credit: Number(line.credit || 0),
            narration: line.narration || narration,
            partnerName: line.partnerName,
            analyticalText:
              line.analytical.length > 0
                ? line.analytical
                    .map((a) => {
                      const cc = (accData?.rows || []).find(
                        (item) => String(item.id) === String(a.costCenterId)
                      );
                      return `${cc?.name ?? "Cost center"} (${a.percentage}%)`;
                    })
                    .join(", ")
                : "",
          };
        }),
      });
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

  const accountsByType = ["Asset", "Liability", "Equity", "Income", "Expense"].map((t) => ({
    type: t,
    items: (accData?.rows || []).filter((a) => a.type === t),
  }));

  const openWizard = () => {
    setVoucherDate(new Date().toISOString().slice(0, 10));
    setNarration("");
    setLines([blankLine(), blankLine()]);
    setSavedVoucher(null);
    setWizardStep(1);
  };

  /** Starts the next voucher without leaving the entry screen. */
  const startNewVoucher = () => {
    setVoucherDate(new Date().toISOString().slice(0, 10));
    setNarration("");
    setLines([blankLine(), blankLine()]);
    setSavedVoucher(null);
    setWizardStep(2);
  };

  /**
   * Copies an existing voucher of any type (JV, SY, BV, CRV, BPV…).
   * Every line column is carried over — account, debit/credit, narration,
   * partner, cost center and the analytical split — only the voucher number is
   * new, because the server generates the next number for the type on save.
   */
  const copyVoucher = async (row: VoucherListRow) => {
    try {
      const res = await fetch(`/api/accounting/vouchers/${row.id}`);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Could not load the voucher to copy");
      const detail = json.row as VoucherListRow & {
        lines: Array<VoucherLineRow & { partnerType?: string; partnerId?: number | null }>;
      };

      setVoucherType(detail.voucherType);
      setVoucherDate(new Date().toISOString().slice(0, 10));
      setNarration(detail.narration || "");
      setLines(
        keepFirstTwo(
          (detail.lines || []).map((line) => ({
            accountId: String(line.accountId ?? ""),
            debit: String(Number(line.debit || 0) || ""),
            credit: String(Number(line.credit || 0) || ""),
            narration: line.narration || "",
            partnerType: line.partnerType || "",
            partnerId: line.partnerId ? String(line.partnerId) : "",
            partnerName: line.partnerName || "",
            costCenterId: line.costCenterId ? String(line.costCenterId) : "",
            analytical: (line.analytical || [])
              .filter((entry) => entry.costCenterId)
              .map((entry) => ({
                costCenterId: String(entry.costCenterId),
                percentage: String(entry.percentage),
              })),
          }))
        )
      );
      setSavedVoucher(null);
      setWizardStep(2);
      toast(`Copied ${detail.voucherNo} — saving will assign the next ${detail.voucherType} number`);
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const closeWizard = () => {
    setWizardStep(0);
    setSavedVoucher(null);
  };

  /** Converts a list row into the shape used by the success bar. */
  const toSavedVoucher = (row: VoucherListRow): SavedVoucher => ({
    id: row.id,
    voucherNo: row.voucherNo,
    voucherType: row.voucherType,
    voucherDate: row.voucherDate,
    narration: row.narration,
    totalDebit: Number(row.totalDebit || 0),
    totalCredit: Number(row.totalCredit || 0),
    status: row.status,
    lines: (row.lines || []).map((l) => ({
      accountCode: l.accountCode,
      accountName: l.accountName,
      debit: Number(l.debit || 0),
      credit: Number(l.credit || 0),
      narration: l.narration || "",
      partnerName: l.partnerName,
      analyticalText:
        l.analytical && l.analytical.length > 0
          ? l.analytical.map((a) => `${a.costCenterName} (${a.percentage}%)`).join(", ")
          : l.costCenterName || "",
    })),
  });

  const savedIndex = savedVoucher
    ? rows.findIndex((row) => row.id === savedVoucher.id)
    : -1;
  const previousVoucher = savedIndex > 0 ? rows[savedIndex - 1] : null;
  const nextVoucher =
    savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null;

  const printSavedVoucher = (voucher: SavedVoucher) =>
    printVoucherA4({
      voucherNo: voucher.voucherNo,
      voucherType: voucher.voucherType,
      voucherDate: voucher.voucherDate,
      narration: voucher.narration,
      totalDebit: voucher.totalDebit,
      totalCredit: voucher.totalCredit,
      status: voucher.status,
      lines: voucher.lines,
    });

  const pdfSavedVoucher = (voucher: SavedVoucher) =>
    exportPDF(
      `Voucher ${voucher.voucherNo}`,
      [
        { key: "account", label: "Account" },
        { key: "debit", label: "Debit" },
        { key: "credit", label: "Credit" },
        { key: "narration", label: "Narration" },
        { key: "analytical", label: "Analytical Distribution" },
      ],
      voucher.lines.map((line) => ({
        account: `${line.accountCode} — ${line.accountName}`,
        debit: line.debit || "",
        credit: line.credit || "",
        narration: line.narration || voucher.narration,
        analytical: line.analyticalText || "",
      })),
      "portrait"
    );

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
              value={searchInput}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search voucher no, type, narration..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <ExportButtons
            title="Accounting Vouchers"
            filename="vouchers"
            table="vouchers"
            columns={[
              { key: "voucherNo", label: "Voucher No" },
              { key: "voucherType", label: "Type" },
              { key: "voucherDate", label: "Date" },
              { key: "narration", label: "Narration" },
              { key: "totalDebit", label: "Amount (PKR)" },
              { key: "status", label: "Status" },
            ]}
            rows={rows}
            fetchRows={fetchAllRows}
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600">
              {error}
              <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
            </div>
          ) : isLoading ? (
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
                  {rows.map((v) => (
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
                            onClick={() => copyVoucher(v)}
                            title="Copy this voucher (new number, same lines)"
                            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100"
                          >
                            <Copy className="w-3.5 h-3.5" />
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

          {total > 0 && (
            <Pagination
              total={total}
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              isLoading={isFetching}
              itemLabel="vouchers"
            />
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
            className="entry-form bg-white rounded-2xl max-w-6xl w-full max-h-[92vh] flex flex-col shadow-xl"
          >
            <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {savedVoucher
                    ? `Voucher ${savedVoucher.voucherNo}`
                    : `Enter ${voucherType} Double-Entry Voucher`}
                </h3>
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="text-xs text-emerald-700 font-semibold hover:underline"
                >
                  ← Change Voucher Type
                </button>
              </div>
              <button type="button" onClick={closeWizard}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 space-y-3 overflow-y-auto">
              {savedVoucher && (
                <EntrySuccessActions
                  title={`Voucher ${savedVoucher.voucherNo}`}
                  summary={`${savedVoucher.voucherType} ${savedVoucher.voucherNo} ${
                    savedVoucher.status === "posted" ? "posted" : savedVoucher.status
                  } · ${formatNum(savedVoucher.totalDebit)} PKR`}
                  fields={[
                    { label: "Voucher No", value: savedVoucher.voucherNo },
                    { label: "Type", value: savedVoucher.voucherType },
                    { label: "Date", value: savedVoucher.voucherDate },
                    { label: "Narration", value: savedVoucher.narration },
                    { label: "Total Debit", value: formatNum(savedVoucher.totalDebit) },
                    { label: "Total Credit", value: formatNum(savedVoucher.totalCredit) },
                    { label: "Status", value: savedVoucher.status },
                  ]}
                  onNew={startNewVoucher}
                  onClose={closeWizard}
                  onPrint={() => printSavedVoucher(savedVoucher)}
                  onPdf={() => pdfSavedVoucher(savedVoucher)}
                  onPrev={
                    previousVoucher
                      ? () => setSavedVoucher(toSavedVoucher(previousVoucher))
                      : undefined
                  }
                  onNext={
                    nextVoucher
                      ? () => setSavedVoucher(toSavedVoucher(nextVoucher))
                      : undefined
                  }
                  hasPrev={Boolean(previousVoucher)}
                  hasNext={Boolean(nextVoucher)}
                  position={
                    savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined
                  }
                  busy={postMut.isPending}
                />
              )}

              {/* Header fields — one compact ruled line each */}
              <div className="grid sm:grid-cols-4 gap-x-3 gap-y-1.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Voucher Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Master Narration
                  </label>
                  <input
                    value={narration}
                    onChange={(e) => setNarration(e.target.value)}
                    placeholder="Describe transaction..."
                    className="w-full text-sm"
                  />
                </div>
              </div>

              {/* Entry lines — everything for one entry on a single ruled row */}
              <div className="grid grid-cols-12 gap-x-2 text-[10px] font-bold uppercase tracking-wide text-slate-500 border-b border-slate-300 pb-1">
                <div className="col-span-12 sm:col-span-3">Account</div>
                <div className="col-span-4 sm:col-span-1 text-right">Debit</div>
                <div className="col-span-4 sm:col-span-1 text-right">Credit</div>
                <div className="col-span-4 sm:col-span-2">Cost Center</div>
                <div className="hidden sm:block sm:col-span-2">Partner</div>
                <div className="hidden sm:block sm:col-span-2">Analytical Split</div>
                <div className="hidden sm:block sm:col-span-1" />
              </div>

              <div>
                {lines.map((line, idx) => {
                  const canRemove = lines.length > 2 && !isBlankLine(line);
                  const update = (patch: Partial<VoucherLineDraft>) => {
                    const next = [...lines];
                    next[idx] = { ...next[idx], ...patch };
                    setLines(next);
                  };
                  const handleRowBlur = (
                    event: React.FocusEvent<HTMLDivElement>
                  ) => {
                    // Only act when focus really left this entry line.
                    if (
                      event.currentTarget.contains(
                        event.relatedTarget as Node | null
                      )
                    ) {
                      return;
                    }
                    setLines(afterLineBlur(lines, idx));
                  };
                  return (
                    <div
                      key={idx}
                      onBlur={handleRowBlur}
                      className="grid grid-cols-12 gap-x-2 gap-y-1 items-start entry-lines-row py-1"
                    >
                      <div className="col-span-12 sm:col-span-3">
                        <select
                          required={!isBlankLine(line)}
                          value={line.accountId}
                          onChange={(e) => update({ accountId: e.target.value })}
                          className="w-full text-xs bg-white"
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

                      <div className="col-span-4 sm:col-span-1">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.debit}
                          onChange={(e) =>
                            update({
                              debit: e.target.value,
                              credit: Number(e.target.value) > 0 ? "" : line.credit,
                            })
                          }
                          className="w-full text-xs font-mono text-right"
                          placeholder="0"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-1">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.credit}
                          onChange={(e) =>
                            update({
                              credit: e.target.value,
                              debit: Number(e.target.value) > 0 ? "" : line.debit,
                            })
                          }
                          className="w-full text-xs font-mono text-right"
                          placeholder="0"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <LookupSelect
                          entity="costCenters"
                          value={line.costCenterId}
                          onChange={(value) => update({ costCenterId: value })}
                          placeholder="None"
                          emptyLabel="None"
                          className="[&>button]:text-xs [&>button]:py-0.5"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <select
                          value={line.partnerType}
                          onChange={(e) =>
                            update({
                              partnerType: e.target.value,
                              partnerId: "",
                              partnerName: "",
                            })
                          }
                          className="w-full text-[11px] bg-white"
                        >
                          <option value="">No Partner</option>
                          <option value="donor">Donor</option>
                          <option value="donee">Donee</option>
                          <option value="vendor">Vendor</option>
                        </select>
                        {line.partnerType && (
                          <LookupSelect
                            entity={`${line.partnerType}s`}
                            value={line.partnerId}
                            onChange={(value) => update({ partnerId: value })}
                            onSelect={(option) =>
                              update({ partnerName: option?.label || "" })
                            }
                            placeholder={`Search ${line.partnerType}...`}
                            emptyLabel={`No ${line.partnerType}`}
                            className="mt-0.5 [&>button]:text-[11px] [&>button]:py-0.5"
                          />
                        )}
                      </div>

                      <div className="col-span-8 sm:col-span-2">
                        <div className="flex flex-wrap items-center gap-1">
                          {line.analytical.map((a, aIdx) => (
                            <span
                              key={aIdx}
                              className="inline-flex items-center gap-0.5 rounded-md border border-amber-200 bg-amber-50/70 pl-1 pr-0.5 py-0.5"
                            >
                              <LookupSelect
                                entity="costCenters"
                                value={a.costCenterId}
                                onChange={(value) => {
                                  const next = [...lines];
                                  const analytical = [...next[idx].analytical];
                                  analytical[aIdx] = { ...analytical[aIdx], costCenterId: value };
                                  next[idx] = { ...next[idx], analytical };
                                  setLines(next);
                                }}
                                placeholder="Cost center"
                                emptyLabel="None"
                                allowClear={false}
                                className="w-24 [&>button]:text-[10px] [&>button]:py-0.5"
                              />
                              <input
                                type="number"
                                value={a.percentage}
                                onChange={(e) => {
                                  const next = [...lines];
                                  const analytical = [...next[idx].analytical];
                                  analytical[aIdx] = {
                                    ...analytical[aIdx],
                                    percentage: e.target.value,
                                  };
                                  next[idx] = { ...next[idx], analytical };
                                  setLines(next);
                                }}
                                className="w-9 text-[10px] text-right font-mono"
                                placeholder="%"
                              />
                              <span className="text-[10px] text-amber-800">%</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...lines];
                                  next[idx] = {
                                    ...next[idx],
                                    analytical: next[idx].analytical.filter(
                                      (_, j) => j !== aIdx
                                    ),
                                  };
                                  setLines(next);
                                }}
                                className="text-rose-600 px-0.5"
                                title="Remove split"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              update({
                                analytical: [
                                  ...line.analytical,
                                  { costCenterId: "", percentage: "50" },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-800 hover:underline"
                            title="Add analytical distribution split"
                          >
                            <PieChart className="w-3 h-3" /> Split
                          </button>
                        </div>
                      </div>

                      <div className="col-span-4 sm:col-span-1 text-right">
                        {canRemove && (
                          <button
                            type="button"
                            onClick={() =>
                              setLines(keepFirstTwo(lines.filter((_, i) => i !== idx)))
                            }
                            className="p-1 text-rose-600"
                            title="Remove this line"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-wrap justify-between items-center gap-3">
              <div className="flex gap-5 text-xs font-mono">
                <span>
                  Debit: <strong>{formatNum(totalDebit)}</strong>
                </span>
                <span>
                  Credit: <strong>{formatNum(totalCredit)}</strong>
                </span>
                <span
                  className={
                    isBalanced
                      ? "text-emerald-700 font-bold"
                      : "text-rose-600 font-bold"
                  }
                >
                  Difference: {formatNum(diff)} {isBalanced ? "✓ Balanced" : "(Must equal 0)"}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={closeWizard}
                  className="px-4 py-2 rounded-lg border bg-white text-xs font-semibold"
                >
                  Close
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
          { key: "narration", label: "Narration" },
          { key: "accountId", label: "Account ID" },
          { key: "accountCode", label: "Account Code" },
          { key: "debit", label: "Debit" },
          { key: "credit", label: "Credit" },
          { key: "costCenterId", label: "Cost Center ID" },
        ]}
        sampleRow={{
          voucherNo: "JV-2026-9001",
          voucherType: "JV",
          voucherDate: "2026-04-01",
          narration: "Office stationery",
          accountId: 1,
          accountCode: "5200",
          debit: 5000,
          credit: 0,
          costCenterId: "",
        }}
        onUpload={async (importRows) => {
          const res = await fetch("/api/accounting/vouchers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ importRows }),
          });
          const json = await readJson(res);
          if (!res.ok) throw new Error(json.error || "Import failed");
          qc.invalidateQueries({ queryKey: ["vouchers"] });
          toast(`Imported ${json.rows?.length || 1} voucher(s)`);
        }}
      />

      <VoucherViewDialog voucherId={viewVoucherId} onClose={() => setViewVoucherId(null)} />
    </ErpShell>
  );
}
