"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import ImportModal from "@/components/ImportModal";
import { useToast } from "@/components/Providers";
import { useListQuery } from "@/hooks/use-list-query";
import EntrySuccessActions from "@/components/EntrySuccessActions";
import RecordViewDialog from "@/components/RecordViewDialog";
import { printReport } from "@/lib/exports";

interface RemoteRequestRow {
  id: number;
  employeeName: string;
  fromDate: string;
  toDate: string;
  location: string;
  reason: string;
  status: string;
}
import { Plus, Upload, Check, Trash2, Laptop, X, Eye, Pencil, Loader2 } from "lucide-react";
import { readJson } from "@/lib/http";

export default function AttendancePage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"register" | "remote">("register");
  const [modalOpen, setModalOpen] = useState(false);
  const [remoteModal, setRemoteModal] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [viewAtt, setViewAtt] = useState<Record<string, unknown> | null>(null);
  const [editAtt, setEditAtt] = useState<Record<string, unknown> | null>(null);
  const [editForm, setEditForm] = useState({
    employeeId: "",
    date: "",
    status: "Present",
    officeTimeIn: "09:00",
    officeTimeOut: "17:00",
    checkIn: "",
    checkOut: "",
    lateMinutes: "0",
    mode: "office",
    remarks: "",
  });
  const [loadingAtt, setLoadingAtt] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    employeeId: "",
    date: today,
    status: "Present",
    checkIn: "09:00",
    checkOut: "17:00",
    mode: "office",
    remarks: "",
  });

  const [rForm, setRForm] = useState({
    employeeId: "",
    fromDate: today,
    toDate: today,
    location: "",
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
    searchInput,
    setSearch,
    setPage,
    setPageSize,
    fetchAllRows,
    refresh,
  } = useListQuery<Record<string, unknown>>({
    url: "/api/hrm/attendance",
    pageSize: 50,
  });

  const { data: remoteData } = useQuery<{
    rows: RemoteRequestRow[];
    total?: number;
  }>({
    queryKey: ["attendance-remote"],
    queryFn: async () => (await fetch("/api/hrm/attendance/remote")).json(),
  });

  const [savedAtt, setSavedAtt] = useState<Record<string, unknown> | null>(null);

  const saveAtt = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/hrm/attendance", {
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
      toast("Attendance marked");
      // Stay in the form: print the marked attendance or enter the next one.
      setSavedAtt(
        (json?.row as Record<string, unknown>) ?? {
          employeeId: form.employeeId,
          date: form.date,
          status: form.status,
          checkIn: form.checkIn,
          checkOut: form.checkOut,
        }
      );
    },
    onError: (e) => toast((e as Error).message, "error"),
  });

  const saveRemote = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/hrm/attendance/remote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rForm),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      qc.invalidateQueries({ queryKey: ["attendance-remote"] });
      toast("Remote work request submitted");
      setRemoteModal(false);
    },
  });

  const savedIndex = savedAtt
    ? rows.findIndex((row) => Number(row.id) === Number(savedAtt.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };

  const approveRemote = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "approve" | "reject" }) => {
      const res = await fetch("/api/hrm/attendance/remote", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      return readJson(res);
    },
    onSuccess: (json) => {
      qc.invalidateQueries({ queryKey: ["list"] });
      qc.invalidateQueries({ queryKey: ["attendance-remote"] });
      qc.invalidateQueries({ queryKey: ["list"] });
      toast(
        json.daysMarked !== undefined
          ? `Remote approved & ${json.daysMarked} weekday(s) auto-marked!`
          : "Request updated"
      );
    },
  });

  const remotes = remoteData?.rows || [];

  /** Opens a register row in the view or edit dialog (full record from the API). */
  const openAtt = async (row: Record<string, unknown>, mode: "view" | "edit") => {
    setLoadingAtt(true);
    try {
      const res = await fetch(`/api/hrm/attendance/${row.id}`);
      const json = await readJson(res);
      const detail = (res.ok ? json.row : row) as Record<string, unknown>;
      if (mode === "view") {
        setViewAtt({ ...row, ...detail });
      } else {
        setEditForm({
          employeeId: detail.employeeId ? String(detail.employeeId) : "",
          date: String(detail.date ?? today),
          status: String(detail.status ?? "Present"),
          officeTimeIn: String(detail.officeTimeIn ?? "09:00"),
          officeTimeOut: String(detail.officeTimeOut ?? "17:00"),
          checkIn: String(detail.checkIn ?? ""),
          checkOut: String(detail.checkOut ?? ""),
          lateMinutes: String(detail.lateMinutes ?? 0),
          mode: String(detail.mode ?? "office"),
          remarks: String(detail.remarks ?? ""),
        });
        setEditAtt({ ...row, ...detail });
      }
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setLoadingAtt(false);
    }
  };

  const updateAtt = useMutation({
    mutationFn: async () => {
      if (!editAtt) return null;
      const res = await fetch(`/api/hrm/attendance/${editAtt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editForm, lateMinutes: Number(editForm.lateMinutes) || 0 }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to update attendance");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      setEditAtt(null);
      toast("Attendance updated");
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  const attIndex = viewAtt ? rows.findIndex((row) => row.id === viewAtt.id) : -1;
  const attPrev = attIndex > 0 ? rows[attIndex - 1] : null;
  const attNext =
    attIndex >= 0 && attIndex < rows.length - 1 ? rows[attIndex + 1] : null;

  const printAttendance = (row: Record<string, unknown>, paper: "A4" | "A5") =>
    printReport({
      paper,
      title: "Attendance Record",
      subtitle: `${String(row.employeeName ?? "")} · ${String(row.date ?? "")}`,
      meta: [
        { label: "Employee", value: String(row.employeeName ?? "-") },
        { label: "Employee code", value: String(row.employeeCode ?? "-") },
        { label: "Date", value: String(row.date ?? "") },
        { label: "Status", value: String(row.status ?? "") },
      ],
      columns: [
        { key: "field", label: "Field" },
        { key: "value", label: "Detail" },
      ],
      rows: [
        { field: "Office shift", value: `${String(row.officeTimeIn ?? "")} – ${String(row.officeTimeOut ?? "")}` },
        { field: "Check in", value: String(row.checkIn || "-") },
        { field: "Check out", value: String(row.checkOut || "-") },
        { field: "Late minutes", value: String(row.lateMinutes ?? 0) },
        { field: "Mode", value: String(row.mode ?? "") },
        { field: "Remarks", value: String(row.remarks || "-") },
      ],
      signatures: ["Employee signature", "Supervisor", "HR / Admin"],
    });

  return (
    <ErpShell
      title="Attendance & Remote Work"
      subtitle="Check-in/out with per-employee late indicator, remote auto-marking (weekends skipped) & CSV import"
      actions={
        <div className="flex gap-2">
          <button
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            <Upload className="w-3.5 h-3.5" /> CSV Import
          </button>
          <button
            onClick={() => setRemoteModal(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-emerald-700 text-emerald-800 bg-emerald-50 text-xs font-semibold"
          >
            <Laptop className="w-3.5 h-3.5" /> Remote Request
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Mark Attendance
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
            <button
              onClick={() => setTab("register")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === "register" ? "bg-emerald-800 text-white" : "text-slate-600"
              }`}
            >
              Attendance Register ({rows.length})
            </button>
            <button
              onClick={() => setTab("remote")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === "remote" ? "bg-emerald-800 text-white" : "text-slate-600"
              }`}
            >
              Remote Work Approvals ({remoteData?.total ?? remotes.length})
            </button>
          </div>
          <ExportButtons
            title="Attendance Register"
            filename="attendance-register"
            table="attendanceLogs"
            columns={[
              { key: "employeeCode", label: "Code" },
              { key: "employeeName", label: "Employee" },
              { key: "date", label: "Date" },
              { key: "status", label: "Status" },
              { key: "checkIn", label: "Check In" },
              { key: "checkOut", label: "Check Out" },
              { key: "lateMinutes", label: "Late (min)" },
              { key: "mode", label: "Mode" },
            ]}
            rows={rows}
            fetchRows={fetchAllRows}
          />
        </div>

        {tab === "register" ? (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {error ? (
              <div className="p-8 text-center text-sm text-rose-600">
                {error}
                <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
              </div>
            ) : isLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading...</div>
            ) : (
              <div className="overflow-x-auto sticky-hscroll">
                <table className="w-full text-xs text-left whitespace-nowrap">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Office Shift</th>
                      <th className="px-4 py-3">Check In</th>
                      <th className="px-4 py-3">Check Out</th>
                      <th className="px-4 py-3">Late Indicator</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r: Record<string, unknown>) => (
                      <tr key={String(r.id)} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold">
                          {String(r.employeeName)} ({String(r.employeeCode)})
                        </td>
                        <td className="px-4 py-3">{String(r.date)}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {String(r.officeTimeIn)} – {String(r.officeTimeOut)}
                        </td>
                        <td className="px-4 py-3 font-mono">{String(r.checkIn || "-")}</td>
                        <td className="px-4 py-3 font-mono">{String(r.checkOut || "-")}</td>
                        <td className="px-4 py-3">
                          {Number(r.lateMinutes) > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                              +{String(r.lateMinutes)} min late
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold">On Time</span>
                          )}
                        </td>
                        <td className="px-4 py-3 capitalize">{String(r.mode)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === "Present"
                                ? "bg-emerald-100 text-emerald-800"
                                : r.status === "Late"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {String(r.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => void openAtt(r, "view")}
                            title="View"
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => void openAtt(r, "edit")}
                            title="Edit"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              await fetch(`/api/hrm/attendance/${r.id}`, { method: "DELETE" });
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
                itemLabel="attendance logs"
              />
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">HR Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {remotes.map((rm: { id: number; employeeName: string; fromDate: string; toDate: string; location: string; reason: string; status: string }) => (
                  <tr key={rm.id}>
                    <td className="px-4 py-3 font-semibold">{rm.employeeName}</td>
                    <td className="px-4 py-3">{rm.fromDate} → {rm.toDate}</td>
                    <td className="px-4 py-3">{rm.location}</td>
                    <td className="px-4 py-3 text-slate-600">{rm.reason}</td>
                    <td className="px-4 py-3 font-bold">{rm.status}</td>
                    <td className="px-4 py-3 text-right">
                      {rm.status === "Pending" && (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => approveRemote.mutate({ id: rm.id, action: "approve" })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-800 text-white font-semibold"
                          >
                            <Check className="w-3 h-3" /> Approve & Auto-Mark
                          </button>
                          <button
                            onClick={() => approveRemote.mutate({ id: rm.id, action: "reject" })}
                            className="px-2.5 py-1 rounded bg-rose-100 text-rose-800 font-semibold"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mark Attendance Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveAtt.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Mark Attendance</h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setSavedAtt(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedAtt && (
              <EntrySuccessActions
                title={`Attendance ${String(savedAtt.date ?? "")}`}
                summary={`Attendance saved · ${String(savedAtt.status ?? "")}`}
                fields={[
                  { label: "Date", value: String(savedAtt.date ?? "") },
                  { label: "Status", value: String(savedAtt.status ?? "") },
                  { label: "Check In", value: String(savedAtt.checkIn ?? "") },
                  { label: "Check Out", value: String(savedAtt.checkOut ?? "") },
                  { label: "Late (min)", value: String(savedAtt.lateMinutes ?? "0") },
                  { label: "Mode", value: String(savedAtt.mode ?? "office") },
                  { label: "Remarks", value: String(savedAtt.remarks ?? "") },
                ]}
                onNew={() => {
                  setSavedAtt(null);
                  setForm({ ...form, employeeId: "", checkIn: "", checkOut: "" });
                }}
                onClose={() => {
                  setModalOpen(false);
                  setSavedAtt(null);
                }}
                onPrev={
                  nav.previous
                    ? () => setSavedAtt(nav.previous as Record<string, unknown>)
                    : undefined
                }
                onNext={
                  nav.next
                    ? () => setSavedAtt(nav.next as Record<string, unknown>)
                    : undefined
                }
                hasPrev={Boolean(nav.previous)}
                hasNext={Boolean(nav.next)}
                position={nav.position}
                busy={saveAtt.isPending}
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
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent (clears times)</option>
                  <option value="Leave">Leave (clears times)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Check In</label>
                <input type="text" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Check Out</label>
                <input type="text" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Save Attendance
            </button>
          </form>
        </div>
      )}

      {/* Remote Request Modal */}
      {remoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveRemote.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Remote Work Request</h3>
              <button type="button" onClick={() => setRemoteModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Employee *</label>
              <LookupSelect
                entity="employees"
                required
                value={rForm.employeeId}
                onChange={(value) => setRForm({ ...rForm, employeeId: value })}
                placeholder="Select Employee..."
                emptyLabel="Clear employee"
              />
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              <div>
                <label className="block text-xs font-semibold mb-1">From Date</label>
                <input type="date" value={rForm.fromDate} onChange={(e) => setRForm({ ...rForm, fromDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">To Date</label>
                <input type="date" value={rForm.toDate} onChange={(e) => setRForm({ ...rForm, toDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Location</label>
              <input value={rForm.location} onChange={(e) => setRForm({ ...rForm, location: e.target.value })} placeholder="Field Camp / Home" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason</label>
              <textarea rows={2} value={rForm.reason} onChange={(e) => setRForm({ ...rForm, reason: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Submit Request
            </button>
          </form>
        </div>
      )}

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Attendance"
        table="attendanceLogs"
        templateColumns={[
          { key: "employeeId", label: "Employee ID" },
          { key: "date", label: "Date (YYYY-MM-DD)" },
          { key: "status", label: "Status" },
          { key: "checkIn", label: "Check In" },
          { key: "checkOut", label: "Check Out" },
        ]}
        sampleRow={{ employeeId: 1, date: today, status: "Present", checkIn: "09:00", checkOut: "17:00" }}
        onUpload={async (importRows) => {
          await fetch("/api/hrm/attendance", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ importRows }),
          });
          qc.invalidateQueries({ queryKey: ["list"] });
          toast("Bulk attendance imported");
        }}
      />
      <RecordViewDialog
        open={Boolean(viewAtt)}
        title="Attendance record"
        subtitle={
          viewAtt
            ? `${String(viewAtt.employeeName ?? "")} · ${String(viewAtt.date ?? "")}`
            : ""
        }
        badge={
          viewAtt ? (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
              {String(viewAtt.status ?? "")}
            </span>
          ) : null
        }
        fields={
          viewAtt
            ? [
                { label: "Employee", value: String(viewAtt.employeeName ?? "-") },
                { label: "Employee code", value: String(viewAtt.employeeCode ?? "-") },
                { label: "Date", value: String(viewAtt.date ?? "") },
                { label: "Status", value: String(viewAtt.status ?? "") },
                {
                  label: "Office shift",
                  value: `${String(viewAtt.officeTimeIn ?? "")} – ${String(
                    viewAtt.officeTimeOut ?? ""
                  )}`,
                },
                { label: "Check in", value: String(viewAtt.checkIn || "-") },
                { label: "Check out", value: String(viewAtt.checkOut || "-") },
                { label: "Late minutes", value: String(viewAtt.lateMinutes ?? 0) },
                { label: "Mode", value: String(viewAtt.mode ?? "") },
                { label: "Remarks", value: String(viewAtt.remarks || "-") },
              ]
            : []
        }
        position={attIndex >= 0 ? `${attIndex + 1} of ${rows.length}` : undefined}
        onClose={() => setViewAtt(null)}
        onPrev={attPrev ? () => void openAtt(attPrev, "view") : undefined}
        onNext={attNext ? () => void openAtt(attNext, "view") : undefined}
        onEdit={
          viewAtt
            ? () => {
                const row = viewAtt;
                setViewAtt(null);
                void openAtt(row, "edit");
              }
            : undefined
        }
        onPrint={viewAtt ? (paper) => printAttendance(viewAtt, paper) : undefined}
      />

      {editAtt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              updateAtt.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-xl"
          >
            <div className="px-5 py-3 border-b flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                Edit attendance · {String(editAtt.employeeName ?? "")}
              </h3>
              <button type="button" onClick={() => setEditAtt(null)}>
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
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Date</label>
                  <input
                    type="date"
                    value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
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
                    {["Present", "Absent", "Leave", "Late", "Half-Day"].map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Office in
                  </label>
                  <input
                    value={editForm.officeTimeIn}
                    onChange={(e) => setEditForm({ ...editForm, officeTimeIn: e.target.value })}
                    placeholder="09:00"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Office out
                  </label>
                  <input
                    value={editForm.officeTimeOut}
                    onChange={(e) => setEditForm({ ...editForm, officeTimeOut: e.target.value })}
                    placeholder="17:00"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Check in
                  </label>
                  <input
                    value={editForm.checkIn}
                    onChange={(e) => setEditForm({ ...editForm, checkIn: e.target.value })}
                    placeholder="09:05"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Check out
                  </label>
                  <input
                    value={editForm.checkOut}
                    onChange={(e) => setEditForm({ ...editForm, checkOut: e.target.value })}
                    placeholder="17:10"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Late minutes
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.lateMinutes}
                    onChange={(e) => setEditForm({ ...editForm, lateMinutes: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mode</label>
                  <select
                    value={editForm.mode}
                    onChange={(e) => setEditForm({ ...editForm, mode: e.target.value })}
                  >
                    <option value="office">Office</option>
                    <option value="remote">Remote</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Remarks
                </label>
                <textarea
                  rows={2}
                  value={editForm.remarks}
                  onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                />
              </div>
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setEditAtt(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateAtt.isPending || loadingAtt}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold disabled:opacity-60"
              >
                {updateAtt.isPending ? (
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
    </ErpShell>
  );
}
