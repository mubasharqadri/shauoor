"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { LEAVE_TYPES } from "@/lib/options";
import { Plus, Check, X, Trash2 } from "lucide-react";

export default function LeavesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    employeeId: "",
    leaveType: "Casual",
    fromDate: today,
    toDate: today,
    reason: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["leaves"],
    queryFn: async () => (await fetch("/api/hrm/leaves")).json(),
  });
  const { data: empData } = useQuery<{ rows: Array<{ id: number; fullName: string }> }>({
    queryKey: ["employees-mini"],
    queryFn: async () => (await fetch("/api/hrm/employees")).json(),
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/hrm/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leaves"] });
      toast("Leave application submitted");
      setModalOpen(false);
    },
  });

  const statusMut = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await fetch(`/api/hrm/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leaves"] });
      toast("Leave status updated");
    },
  });

  const rows = data?.rows || [];

  return (
    <ErpShell
      title="Leave Management"
      subtitle="Casual, Sick, Annual, Maternity, Hajj, Umrah & Special leave applications"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Apply Leave
        </button>
      }
    >
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading leaves...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">From → To</th>
                  <th className="px-4 py-3">Days</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((l: { id: number; employeeName: string; leaveType: string; fromDate: string; toDate: string; days: number; reason: string; status: string }) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-semibold">{l.employeeName}</td>
                    <td className="px-4 py-3">{l.leaveType}</td>
                    <td className="px-4 py-3">{l.fromDate} → {l.toDate}</td>
                    <td className="px-4 py-3 font-bold">{l.days}</td>
                    <td className="px-4 py-3 text-slate-600">{l.reason}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          l.status === "Approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : l.status === "Rejected"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        {l.status === "Pending" && (
                          <>
                            <button
                              onClick={() => statusMut.mutate({ id: l.id, status: "Approved" })}
                              className="p-1.5 rounded bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              title="Approve"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => statusMut.mutate({ id: l.id, status: "Rejected" })}
                              className="p-1.5 rounded bg-rose-50 text-rose-700 hover:bg-rose-100"
                              title="Reject"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={async () => {
                            await fetch(`/api/hrm/leaves/${l.id}`, { method: "DELETE" });
                            qc.invalidateQueries({ queryKey: ["leaves"] });
                          }}
                          className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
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
              <h3 className="font-bold text-slate-900">New Leave Application</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Employee *</label>
              <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="">Select Employee...</option>
                {(empData?.rows || []).map((em) => (
                  <option key={em.id} value={String(em.id)}>{em.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Leave Type</label>
              <select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                {LEAVE_TYPES.map((lt) => (
                  <option key={lt} value={lt}>{lt}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">From Date</label>
                <input type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">To Date</label>
                <input type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason</label>
              <textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Submit Application
            </button>
          </form>
        </div>
      )}
    </ErpShell>
  );
}
