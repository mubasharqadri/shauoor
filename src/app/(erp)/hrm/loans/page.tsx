"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum } from "@/lib/exports";
import { Plus, X, Trash2 } from "lucide-react";
import { useListQuery } from "@/hooks/use-list-query";
import { readJson } from "@/lib/http";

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
  const [form, setForm] = useState({
    employeeId: "",
    amount: "",
    installments: "6",
    startDate: new Date().toISOString().slice(0, 10),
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
      setModalOpen(false);
    },
    onError: (err) => toast((err as Error).message, "error"),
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
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Issue Employee Loan</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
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
            <div className="grid grid-cols-2 gap-3">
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

      <VoucherViewDialog voucherId={viewVoucherId} onClose={() => setViewVoucherId(null)} />
    </ErpShell>
  );
}
