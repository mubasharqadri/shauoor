"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import { useToast } from "@/components/Providers";
import { LEAVE_TYPES } from "@/lib/options";
import { Plus, Check, X, Trash2 } from "lucide-react";
import { useListQuery } from "@/hooks/use-list-query";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import { readJson } from "@/lib/http";

interface LeaveListRow {
  id: number;
  employeeName: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: string;
}

export default function LeavesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const initialForm = {
    employeeId: "",
    leaveType: "Casual",
    fromDate: today,
    toDate: today,
    reason: "",
  };
  const [form, setForm] = useState(initialForm);
  const [saved, setSaved] = useState<LeaveListRow | null>(null);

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
  } = useListQuery<LeaveListRow>({ url: "/api/hrm/leaves", pageSize: 25 });
  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/hrm/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed");
      return json;
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast("Leave application submitted");
      // Stay in the form: show the saved application with print / new / navigation.
      setSaved(
        (json?.row as LeaveListRow) ?? ({
          id: 0,
          employeeName: "",
          leaveType: form.leaveType,
          fromDate: form.fromDate,
          toDate: form.toDate,
          days: 0,
          reason: form.reason,
          status: "Pending",
        } as LeaveListRow)
      );
    },
  });

  const savedIndex = saved ? rows.findIndex((row) => row.id === saved.id) : -1;
  const savedNav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };

  const statusMut = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await fetch(`/api/hrm/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast("Leave status updated");
    },
  });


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
        {error ? (
          <div className="p-8 text-center text-sm text-rose-600">
            {error}
            <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
          </div>
        ) : isLoading ? (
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
                {rows.map((l) => (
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
                            qc.invalidateQueries({ queryKey: ["list"] });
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

        {total > 0 && (
          <Pagination
            total={total}
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            isLoading={isFetching}
            itemLabel="leave applications"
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
              <h3 className="font-bold text-slate-900">New Leave Application</h3>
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
                title={`Leave application ${saved.id ? `#${saved.id}` : ""}`}
                summary={`Leave saved · ${saved.leaveType} (${saved.status})`}
                fields={[
                  { label: "Employee", value: saved.employeeName || "-" },
                  { label: "Leave Type", value: saved.leaveType },
                  { label: "From", value: saved.fromDate },
                  { label: "To", value: saved.toDate },
                  { label: "Days", value: String(saved.days ?? "") },
                  { label: "Reason", value: saved.reason || "-" },
                  { label: "Status", value: saved.status },
                ]}
                onNew={() => {
                  setSaved(null);
                  setForm(initialForm);
                }}
                onClose={() => {
                  setModalOpen(false);
                  setSaved(null);
                }}
                onPrev={
                  savedNav.previous
                    ? () => {
                        setSaved(savedNav.previous!);
                        setForm({
                          ...initialForm,
                          leaveType: savedNav.previous!.leaveType,
                          fromDate: savedNav.previous!.fromDate,
                          toDate: savedNav.previous!.toDate,
                          reason: savedNav.previous!.reason,
                        });
                      }
                    : undefined
                }
                onNext={
                  savedNav.next
                    ? () => {
                        setSaved(savedNav.next!);
                        setForm({
                          ...initialForm,
                          leaveType: savedNav.next!.leaveType,
                          fromDate: savedNav.next!.fromDate,
                          toDate: savedNav.next!.toDate,
                          reason: savedNav.next!.reason,
                        });
                      }
                    : undefined
                }
                hasPrev={Boolean(savedNav.previous)}
                hasNext={Boolean(savedNav.next)}
                position={savedNav.position}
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
              <label className="block text-xs font-semibold mb-1">Leave Type</label>
              <select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                {LEAVE_TYPES.map((lt) => (
                  <option key={lt} value={lt}>{lt}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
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
