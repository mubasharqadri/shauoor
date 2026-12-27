"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum, printReport } from "@/lib/exports";
import { Plus, Check, X, Trash2, Eye, Pencil, Printer, Loader2 } from "lucide-react";
import { useListQuery } from "@/hooks/use-list-query";
import { readJson } from "@/lib/http";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import RecordViewDialog from "@/components/RecordViewDialog";

interface AdvanceListRow {
  id: number;
  employeeName: string;
  advanceType: string;
  monthKey: string;
  amount: string;
  status: string;
  approvedBy: string;
  voucherId: number | null;
  voucherNo: string;
}

export default function AdvancesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [saved, setSaved] = useState<Record<string, unknown> | null>(null);
  const [viewRow, setViewRow] = useState<Record<string, unknown> | null>(null);
  const [editRow, setEditRow] = useState<Record<string, unknown> | null>(null);
  const [editForm, setEditForm] = useState({
    employeeId: "",
    advanceType: "Advance for the month",
    monthKey: "",
    amount: "",
    reason: "",
    status: "Pending",
  });
  const [form, setForm] = useState({
    employeeId: "",
    advanceType: "Advance for the month",
    monthKey: new Date().toISOString().slice(0, 7),
    amount: "",
    reason: "",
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
  } = useListQuery<AdvanceListRow>({ url: "/api/hrm/advances", pageSize: 25 });
  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/hrm/advances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Policy rejected advance");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast("Advance request created");
      // Stay in the form with print / new / navigation actions.
      setSaved((json?.row as Record<string, unknown>) ?? { ...form });
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const approveMut = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "approve" | "reject" }) => {
      const res = await fetch(`/api/hrm/advances/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed");
      return json;
    },
    onSuccess: (json, vars) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast(
        vars.action === "approve"
          ? `Approved & posted voucher ${json.row?.voucherNo || ""}`
          : "Rejected"
      );
    },
    onError: (e) => toast((e as Error).message, "error"),
  });


  const savedIndex = saved ? rows.findIndex((row) => row.id === Number(saved.id)) : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };

  const openRow = async (row: AdvanceListRow, mode: "view" | "edit") => {
    try {
      const res = await fetch(`/api/hrm/advances/${row.id}`);
      const json = await readJson(res);
      const detail = (res.ok ? json.row : row) as Record<string, unknown>;
      if (mode === "view") {
        setViewRow(detail);
      } else {
        setEditForm({
          employeeId: detail.employeeId ? String(detail.employeeId) : "",
          advanceType: String(detail.advanceType ?? "Advance for the month"),
          monthKey: String(detail.monthKey ?? ""),
          amount: String(detail.amount ?? ""),
          reason: String(detail.reason ?? ""),
          status: String(detail.status ?? "Pending"),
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
      const res = await fetch(`/api/hrm/advances/${editRow.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit", ...editForm }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Update failed");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      setEditRow(null);
      toast("Advance updated");
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const viewIndex = viewRow ? rows.findIndex((row) => row.id === Number(viewRow.id)) : -1;
  const viewPrev = viewIndex > 0 ? rows[viewIndex - 1] : null;
  const viewNext =
    viewIndex >= 0 && viewIndex < rows.length - 1 ? rows[viewIndex + 1] : null;

  const printAdvance = (row: Record<string, unknown>, paper: "A4" | "A5") =>
    printReport({
      paper,
      title: "Staff Advance Voucher Slip",
      subtitle: `${String(row.employeeName ?? "")} · ${String(row.monthKey ?? "")}`,
      meta: [
        { label: "Employee", value: String(row.employeeName ?? "-") },
        { label: "Designation", value: String(row.designation ?? "-") },
        { label: "Advance type", value: String(row.advanceType ?? "-") },
        { label: "Month", value: String(row.monthKey ?? "-") },
        { label: "Amount", value: `PKR ${formatNum(String(row.amount ?? "0"))}` },
        { label: "Status", value: String(row.status ?? "") },
        { label: "Approved by", value: String(row.approvedBy || "-") },
        { label: "Voucher", value: String(row.voucherNo || "-") },
      ],
      columns: [
        { key: "field", label: "Field" },
        { key: "value", label: "Detail" },
      ],
      rows: [
        { field: "Reason", value: String(row.reason || "-") },
        { field: "Amount", value: `PKR ${formatNum(String(row.amount ?? "0"))}` },
        { field: "Month", value: String(row.monthKey ?? "-") },
      ],
      signatures: ["Employee signature", "Accounts", "Approved by"],
    });

  return (
    <ErpShell
      title="Employee Advances"
      subtitle="Policy-enforced salary advances (<= salary, <=50% after 15th, probation pro-rata) with auto voucher"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Request Advance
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
          <div className="p-8 text-center text-sm text-slate-500">Loading advances...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3 text-right">Amount (PKR)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Approved By</th>
                  <th className="px-4 py-3">Voucher</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-semibold">{a.employeeName}</td>
                    <td className="px-4 py-3">{a.advanceType}</td>
                    <td className="px-4 py-3">{a.monthKey}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{formatNum(a.amount)}</td>
                    <td className="px-4 py-3 font-bold">{a.status}</td>
                    <td className="px-4 py-3 text-slate-600">{a.approvedBy || "-"}</td>
                    <td className="px-4 py-3">
                      {a.voucherId ? (
                        <button
                          onClick={() => setViewVoucherId(a.voucherId)}
                          className="font-mono font-semibold text-emerald-800 underline"
                        >
                          {a.voucherNo}
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        {a.status === "Pending" && (
                          <>
                            <button
                              onClick={() => approveMut.mutate({ id: a.id, action: "approve" })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-800 text-white font-semibold"
                            >
                              <Check className="w-3 h-3" /> Approve & Post
                            </button>
                            <button
                              onClick={() => approveMut.mutate({ id: a.id, action: "reject" })}
                              className="px-2 py-1 rounded bg-rose-100 text-rose-800 font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => void openRow(a, "view")}
                          title="View"
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => void openRow(a, "edit")}
                          title="Edit"
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await fetch(`/api/hrm/advances/${a.id}`, { method: "DELETE" });
                            qc.invalidateQueries({ queryKey: ["list"] });
                          }}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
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
            itemLabel="advance requests"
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
              <h3 className="font-bold text-slate-900">Request Salary Advance</h3>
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
                title={`Salary advance ${saved.id ? `#${String(saved.id)}` : ""}`}
                summary={`Advance request saved · ${String(saved.status ?? "pending")}`}
                fields={[
                  { label: "Advance ID", value: String(saved.id ?? "") },
                  { label: "Advance Type", value: String(saved.advanceType ?? "") },
                  { label: "Month", value: String(saved.monthKey ?? "") },
                  { label: "Amount", value: formatNum(String(saved.amount ?? "0")) },
                  { label: "Reason", value: String(saved.reason ?? "") },
                  { label: "Status", value: String(saved.status ?? "") },
                  { label: "Voucher No", value: String(saved.voucherNo ?? "") },
                ]}
                onNew={() => {
                  setSaved(null);
                  setForm({
                    employeeId: "",
                    advanceType: "Advance for the month",
                    monthKey: new Date().toISOString().slice(0, 7),
                    amount: "",
                    reason: "",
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
            <div>
              <label className="block text-xs font-semibold mb-1">Advance Type</label>
              <select value={form.advanceType} onChange={(e) => setForm({ ...form, advanceType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="Advance for the month">Advance for the month</option>
                <option value="Advance against salary of the month">Advance against salary of the month</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Month</label>
                <input type="month" value={form.monthKey} onChange={(e) => setForm({ ...form, monthKey: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Amount (PKR) *</label>
                <input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason</label>
              <textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Submit Advance Request
            </button>
          </form>
        </div>
      )}

      <RecordViewDialog
        open={Boolean(viewRow)}
        title={viewRow ? `Staff advance #${String(viewRow.id)}` : "Staff advance"}
        subtitle={
          viewRow
            ? `${String(viewRow.employeeName ?? "")} · ${String(viewRow.monthKey ?? "")}`
            : ""
        }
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
                { label: "Advance type", value: String(viewRow.advanceType ?? "-") },
                { label: "Month", value: String(viewRow.monthKey ?? "-") },
                { label: "Amount", value: `PKR ${formatNum(String(viewRow.amount ?? "0"))}` },
                { label: "Status", value: String(viewRow.status ?? "") },
                { label: "Approved by", value: String(viewRow.approvedBy || "-") },
                { label: "Voucher", value: String(viewRow.voucherNo || "-") },
                { label: "Reason", value: String(viewRow.reason || "-") },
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
                void openRow({ id: Number(row.id) } as AdvanceListRow, "edit");
              }
            : undefined
        }
        onPrint={viewRow ? (paper) => printAdvance(viewRow, paper) : undefined}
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
              <h3 className="font-bold text-slate-900">Edit staff advance #{String(editRow.id)}</h3>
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
                    Advance type
                  </label>
                  <input
                    value={editForm.advanceType}
                    onChange={(e) => setEditForm({ ...editForm, advanceType: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Month (YYYY-MM)
                  </label>
                  <input
                    value={editForm.monthKey}
                    onChange={(e) => setEditForm({ ...editForm, monthKey: e.target.value })}
                    placeholder="2026-12"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Amount *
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
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  >
                    {["Pending", "Approved", "Rejected", "Settled"].map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Reason
                </label>
                <textarea
                  rows={2}
                  value={editForm.reason}
                  onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                />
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
