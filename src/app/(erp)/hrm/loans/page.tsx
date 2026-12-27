"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum, printReport } from "@/lib/exports";
import { Plus, X, Trash2, Eye, Pencil, Check, Loader2 } from "lucide-react";
import { useListQuery } from "@/hooks/use-list-query";
import { readJson } from "@/lib/http";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import RecordViewDialog from "@/components/RecordViewDialog";

interface LoanListRow {
  id: number;
  employeeName: string;
  amount: string;
  installments: number;
  monthlyDeduction: string;
  remainingAmount: string;
  status: string;
  voucherId: number | null;
  voucherNo: string;
}

export default function LoansPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [saved, setSaved] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState({
    employeeId: "",
    amount: "",
    installments: "6",
    startDate: new Date().toISOString().slice(0, 10),
  });
  const [viewRow, setViewRow] = useState<Record<string, unknown> | null>(null);
  const [editRow, setEditRow] = useState<Record<string, unknown> | null>(null);
  const [editForm, setEditForm] = useState({
    employeeId: "",
    amount: "",
    installments: "6",
    startDate: "",
    monthlyDeduction: "",
    paidAmount: "0",
    remainingAmount: "",
    status: "Active",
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
    setPage,
    setPageSize,
    refresh,
  } = useListQuery<LoanListRow>({ url: "/api/hrm/loans", pageSize: 25 });
  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/hrm/loans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Policy rejected loan");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast(`Loan issued! Voucher: ${json.row?.voucherNo || ""}`);
      // Stay in the form with print / new / navigation actions.
      setSaved((json?.row as Record<string, unknown>) ?? { ...form, voucherNo: "" });
    },
    onError: (err) => toast((err as Error).message, "error"),
  });


  const savedIndex = saved ? rows.findIndex((row) => row.id === Number(saved.id)) : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };

  const openRow = async (row: LoanListRow, mode: "view" | "edit") => {
    try {
      const res = await fetch(`/api/hrm/loans/${row.id}`);
      const json = await readJson(res);
      const detail = (res.ok ? json.row : row) as Record<string, unknown>;
      if (mode === "view") {
        setViewRow(detail);
      } else {
        setEditForm({
          employeeId: detail.employeeId ? String(detail.employeeId) : "",
          amount: String(detail.amount ?? ""),
          installments: String(detail.installments ?? 6),
          startDate: String(detail.startDate ?? ""),
          monthlyDeduction: String(detail.monthlyDeduction ?? ""),
          paidAmount: String(detail.paidAmount ?? "0"),
          remainingAmount: String(detail.remainingAmount ?? ""),
          status: String(detail.status ?? "Active"),
        });
        setEditRow(detail);
      }
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const editMut = useMutation({
    mutationFn: async () => {
      if (!editRow) return null;
      const res = await fetch(`/api/hrm/loans/${editRow.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Update failed");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      setEditRow(null);
      toast("Loan updated");
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const viewIndex = viewRow ? rows.findIndex((row) => row.id === Number(viewRow.id)) : -1;
  const viewPrev = viewIndex > 0 ? rows[viewIndex - 1] : null;
  const viewNext =
    viewIndex >= 0 && viewIndex < rows.length - 1 ? rows[viewIndex + 1] : null;

  const printLoan = (row: Record<string, unknown>, paper: "A4" | "A5") =>
    printReport({
      paper,
      title: "Employee Loan Statement",
      subtitle: `${String(row.employeeName ?? "")} · ${String(row.status ?? "")}`,
      meta: [
        { label: "Employee", value: String(row.employeeName ?? "-") },
        { label: "Designation", value: String(row.designation ?? "-") },
        { label: "Loan amount", value: `PKR ${formatNum(String(row.amount ?? "0"))}` },
        { label: "Installments", value: String(row.installments ?? "") },
        {
          label: "Monthly deduction",
          value: `PKR ${formatNum(String(row.monthlyDeduction ?? "0"))}`,
        },
        { label: "Paid", value: `PKR ${formatNum(String(row.paidAmount ?? "0"))}` },
        { label: "Remaining", value: `PKR ${formatNum(String(row.remainingAmount ?? "0"))}` },
        { label: "Voucher", value: String(row.voucherNo || "-") },
      ],
      columns: [
        { key: "field", label: "Field" },
        { key: "value", label: "Detail" },
      ],
      rows: [
        { field: "Start date", value: String(row.startDate ?? "-") },
        { field: "Installments", value: String(row.installments ?? "") },
        {
          field: "Monthly deduction",
          value: `PKR ${formatNum(String(row.monthlyDeduction ?? "0"))}`,
        },
        { field: "Status", value: String(row.status ?? "") },
      ],
      signatures: ["Employee signature", "Accounts", "Approved by"],
    });

  return (
    <ErpShell
      title="Employee Loans"
      subtitle="Policy-enforced staff loans (max 3 months salary cap, max 2 active, <=12 months, no probation)"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Issue Staff Loan
        </button>
      }
    >
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-600">
            {error}
            <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
          </div>
        ) : isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading loans...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3 text-right">Principal</th>
                  <th className="px-4 py-3">Installments</th>
                  <th className="px-4 py-3 text-right">Monthly Ded</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Voucher</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-semibold">{l.employeeName}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{formatNum(l.amount)}</td>
                    <td className="px-4 py-3">{l.installments} mo</td>
                    <td className="px-4 py-3 text-right font-mono">{formatNum(l.monthlyDeduction)}</td>
                    <td className="px-4 py-3 text-right font-mono text-amber-800 font-bold">{formatNum(l.remainingAmount)}</td>
                    <td className="px-4 py-3 font-bold">{l.status}</td>
                    <td className="px-4 py-3">
                      {l.voucherId ? (
                        <button onClick={() => setViewVoucherId(l.voucherId)} className="font-mono font-semibold text-emerald-800 underline">
                          {l.voucherNo}
                        </button>
                      ) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => void openRow(l, "view")}
                        title="View"
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void openRow(l, "edit")}
                        title="Edit"
                        className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await fetch(`/api/hrm/loans/${l.id}`, { method: "DELETE" });
                          qc.invalidateQueries({ queryKey: ["list"] });
                        }}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
            itemLabel="staff loans"
          />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Issue Employee Loan</h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setSaved(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saved && (
              <EntrySuccessActions
                title={`Staff loan ${saved.id ? `#${String(saved.id)}` : ""}`}
                summary={`Loan issued · PKR ${formatNum(String(saved.amount ?? "0"))}`}
                fields={[
                  { label: "Loan ID", value: String(saved.id ?? "") },
                  { label: "Amount", value: formatNum(String(saved.amount ?? "0")) },
                  { label: "Installments", value: String(saved.installments ?? "") },
                  { label: "Monthly Deduction", value: formatNum(String(saved.monthlyDeduction ?? "0")) },
                  { label: "Remaining", value: formatNum(String(saved.remainingAmount ?? "0")) },
                  { label: "Status", value: String(saved.status ?? "") },
                  { label: "Voucher No", value: String(saved.voucherNo ?? "") },
                ]}
                onNew={() => {
                  setSaved(null);
                  setForm({
                    employeeId: "",
                    amount: "",
                    installments: "6",
                    startDate: new Date().toISOString().slice(0, 10),
                  });
                }}
                onClose={() => {
                  setModalOpen(false);
                  setSaved(null);
                }}
                onPrev={nav.previous ? () => setSaved(nav.previous as unknown as Record<string, unknown>) : undefined}
                onNext={nav.next ? () => setSaved(nav.next as unknown as Record<string, unknown>) : undefined}
                hasPrev={Boolean(nav.previous)}
                hasNext={Boolean(nav.next)}
                position={nav.position}
                busy={createMut.isPending}
              />
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Employee *</label>
              <LookupSelect
                entity="employees"
                required
                value={form.employeeId}
                onChange={(value) => setForm({ ...form, employeeId: value })}
                placeholder="Select Employee..."
                emptyLabel="Clear employee"
              />
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Amount (PKR) *</label>
                <input type="number" required min={1000} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Installments (1–12)</label>
                <input type="number" required min={1} max={12} value={form.installments} onChange={(e) => setForm({ ...form, installments: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Start Date</label>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {form.amount && form.installments && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
                Monthly Payroll Deduction:{" "}
                <strong>PKR {formatNum(Number(form.amount) / Math.max(1, Number(form.installments)))}</strong>
              </div>
            )}
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Approve & Disburse Loan
            </button>
          </form>
        </div>
      )}

      <RecordViewDialog
        open={Boolean(viewRow)}
        title={viewRow ? `Employee loan #${String(viewRow.id)}` : "Employee loan"}
        subtitle={viewRow ? String(viewRow.employeeName ?? "") : ""}
        badge={
          viewRow ? (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
              {String(viewRow.status ?? "")}
            </span>
          ) : null
        }
        fields={
          viewRow
            ? [
                { label: "Employee", value: String(viewRow.employeeName ?? "-") },
                { label: "Designation", value: String(viewRow.designation ?? "-") },
                { label: "Loan amount", value: formatNum(String(viewRow.amount ?? "0")) },
                { label: "Installments", value: String(viewRow.installments ?? "") },
                {
                  label: "Monthly deduction",
                  value: formatNum(String(viewRow.monthlyDeduction ?? "0")),
                },
                { label: "Paid", value: formatNum(String(viewRow.paidAmount ?? "0")) },
                { label: "Remaining", value: formatNum(String(viewRow.remainingAmount ?? "0")) },
                { label: "Start date", value: String(viewRow.startDate ?? "-") },
                { label: "Status", value: String(viewRow.status ?? "") },
                { label: "Approved by", value: String(viewRow.approvedBy || "-") },
                { label: "Voucher", value: String(viewRow.voucherNo || "-") },
              ]
            : []
        }
        position={viewIndex >= 0 ? `${viewIndex + 1} of ${rows.length}` : undefined}
        onClose={() => setViewRow(null)}
        onPrev={viewPrev ? () => void openRow(viewPrev, "view") : undefined}
        onNext={viewNext ? () => void openRow(viewNext, "view") : undefined}
        onEdit={
          viewRow
            ? () => {
                const row = viewRow;
                setViewRow(null);
                void openRow({ id: Number(row.id) } as LoanListRow, "edit");
              }
            : undefined
        }
        onPrint={viewRow ? (paper) => printLoan(viewRow, paper) : undefined}
      />

      {editRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              editMut.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-xl"
          >
            <div className="px-5 py-3 border-b flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Edit employee loan #{String(editRow.id)}</h3>
              <button type="button" onClick={() => setEditRow(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Employee
                </label>
                <LookupSelect
                  entity="employees"
                  value={editForm.employeeId}
                  onChange={(value) => setEditForm({ ...editForm, employeeId: value })}
                  placeholder="Select employee..."
                  emptyLabel="Clear employee"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Loan amount *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={editForm.amount}
                    onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                    className="font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Installments
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editForm.installments}
                    onChange={(e) => setEditForm({ ...editForm, installments: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Start date
                  </label>
                  <input
                    type="date"
                    value={editForm.startDate}
                    onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Monthly deduction
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={editForm.monthlyDeduction}
                    onChange={(e) =>
                      setEditForm({ ...editForm, monthlyDeduction: e.target.value })
                    }
                    className="font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Paid amount
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={editForm.paidAmount}
                    onChange={(e) => setEditForm({ ...editForm, paidAmount: e.target.value })}
                    className="font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Remaining
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={editForm.remainingAmount}
                    onChange={(e) =>
                      setEditForm({ ...editForm, remainingAmount: e.target.value })
                    }
                    className="font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  >
                    <option value="Active">Active</option>
                    <option value="Settled">Settled</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setEditRow(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editMut.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold disabled:opacity-60"
              >
                {editMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}

      <VoucherViewDialog voucherId={viewVoucherId} onClose={() => setViewVoucherId(null)} />
    </ErpShell>
  );
}
