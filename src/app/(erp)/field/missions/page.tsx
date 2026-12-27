"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import { useToast } from "@/components/Providers";
import { useListQuery, useDebouncedValue, type ListResponse } from "@/hooks/use-list-query";
import { MISSION_TYPES, MISSION_URGENCIES, MISSION_STATUSES } from "@/lib/options";
import { Plus, Search, Users, Eye, Trash2, X, Check } from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";
import EntrySuccessActions from "@/components/EntrySuccessActions";

interface MissionRow {
  id: number;
  title: string;
  missionType: string;
  customType: string;
  urgency: string;
  status: string;
  missionDate: string;
  dueDate: string;
  cityName: string;
  areaText: string;
  maxHelpers: number;
  shareOnWebsite: boolean;
  description: string;
  notes: string;
  assignments: Array<{
    id: number;
    volunteerId: number;
    volunteerName: string;
    volunteerType: string;
    note: string;
    joinedViaPublic: boolean;
  }>;
  results: Array<{
    id: number;
    volunteerName: string;
    outcome: string;
    feedback: string;
    location: string;
    mediaUrls: string[];
  }>;
}

interface MissionListResponse extends ListResponse<MissionRow> {
  customTypes: Array<{ id: number; name: string }>;
}

export default function FieldMissionsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [viewMission, setViewMission] = useState<MissionRow | null>(null);
  const [assignModal, setAssignModal] = useState<MissionRow | null>(null);
  const [volSearch, setVolSearch] = useState("");
  const [selectedVols, setSelectedVols] = useState<number[]>([]);
  const [assignNote, setAssignNote] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    title: "",
    missionType: "Food Drive",
    customType: "",
    confirmCustomType: false,
    urgency: "High",
    status: "Active",
    missionDate: today,
    dueDate: "",
    countryId: "",
    provinceId: "",
    districtId: "",
    cityId: "",
    areaText: "",
    areaOther: "",
    maxHelpers: "10",
    shareOnWebsite: true,
    description: "",
    notes: "",
    volunteerIds: [] as number[],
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
    response,
  } = useListQuery<MissionRow, MissionListResponse>({
    url: "/api/field/missions",
    pageSize: 25,
  });
  const customTypes = response?.customTypes ?? [];

  const volTerm = useDebouncedValue(volSearch, 250);
  const { data: volsData } = useQuery<{
    rows: Array<{ id: number; fullName: string; volunteerType: string; city: string; skills: string }>;
    total: number;
    truncated: boolean;
  }>({
    queryKey: ["field-volunteers", volTerm],
    queryFn: async () =>
      (
        await fetch(
          `/api/field/volunteers?limit=100&q=${encodeURIComponent(volTerm)}`
        )
      ).json(),
  });

  const [savedMission, setSavedMission] = useState<Record<string, unknown> | null>(null);

  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/field/missions", {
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
      toast("Mission created!");
      // Stay in the form so the mission can be printed / the next one entered.
      setSavedMission((json?.row as Record<string, unknown>) ?? { ...form });
    },
    onError: (e) => toast((e as Error).message, "error"),
  });

  const assignMut = useMutation({
    mutationFn: async () => {
      if (!assignModal) return;
      const res = await fetch(`/api/field/missions/${assignModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign",
          volunteerIds: selectedVols,
          note: assignNote,
        }),
      });
      if (!res.ok) throw new Error("Assignment failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      toast("Team assigned to mission!");
      setAssignModal(null);
      setSelectedVols([]);
      setAssignNote("");
    },
  });

  const allVols = volsData?.rows ?? [];

  const savedIndex = savedMission
    ? rows.findIndex((row) => Number(row.id) === Number(savedMission.id))
    : -1;
  const nav = {
    previous: savedIndex > 0 ? rows[savedIndex - 1] : null,
    next: savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null,
    position: savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined,
  };

  return (
    <ErpShell
      title="Field Operations — Missions"
      subtitle="Dispatch rescue & relief teams, publish public drives & review mobile field outcomes"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> New Mission
        </button>
      }
    >
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search missions by title, type, city..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600">
              {error}
              <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
            </div>
          ) : isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading missions...</div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Mission Title</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Urgency</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Team</th>
                    <th className="px-4 py-3">Website</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 font-bold text-slate-900">{m.title}</td>
                      <td className="px-4 py-3">{m.customType || m.missionType}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-[10px]">
                          {m.urgency}
                        </span>
                      </td>
                      <td className="px-4 py-3">{m.areaText} ({m.cityName || "PK"})</td>
                      <td className="px-4 py-3 font-semibold text-emerald-800">
                        {m.assignments.length} / {m.maxHelpers}
                      </td>
                      <td className="px-4 py-3">{m.shareOnWebsite ? "Public" : "Internal"}</td>
                      <td className="px-4 py-3 font-semibold">{m.status}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => setViewMission(m)}
                            title="View Team & Results"
                            className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setAssignModal(m)}
                            title="Assign Volunteers"
                            className="p-1.5 rounded hover:bg-emerald-50 text-emerald-800"
                          >
                            <Users className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              if (window.confirm(`Delete mission "${m.title}"?`)) {
                                await fetch(`/api/field/missions/${m.id}`, { method: "DELETE" });
                                qc.invalidateQueries({ queryKey: ["list"] });
                              }
                            }}
                            className="p-1.5 rounded hover:bg-rose-50 text-rose-600"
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
              itemLabel="missions"
            />
          )}
        </div>
      </div>

      {/* Create Mission Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-xl"
          >
            <div className="px-6 py-4 border-b flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Create Field Mission</h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setSavedMission(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedMission && (
              <div className="px-4 pt-3">
                <EntrySuccessActions
                  title={`Mission ${String(savedMission.missionNo ?? savedMission.title ?? "")}`}
                  summary={`Mission saved · ${String(savedMission.status ?? "planned")}`}
                  fields={[
                    { label: "Mission No", value: String(savedMission.missionNo ?? "") },
                    { label: "Title", value: String(savedMission.title ?? "") },
                    { label: "Type", value: String(savedMission.missionType ?? "") },
                    { label: "Status", value: String(savedMission.status ?? "") },
                    { label: "Date", value: String(savedMission.missionDate ?? "") },
                    { label: "Location", value: String(savedMission.location ?? "") },
                    { label: "Volunteers", value: String(savedMission.volunteerCount ?? "") },
                  ]}
                  onNew={() => {
                    setSavedMission(null);
                    setForm({ ...form, title: "", description: "", notes: "" });
                  }}
                  onClose={() => {
                    setModalOpen(false);
                    setSavedMission(null);
                  }}
                  onPrev={
                    nav.previous
                      ? () => setSavedMission(nav.previous as unknown as Record<string, unknown>)
                      : undefined
                  }
                  onNext={
                    nav.next
                      ? () => setSavedMission(nav.next as unknown as Record<string, unknown>)
                      : undefined
                  }
                  hasPrev={Boolean(nav.previous)}
                  hasNext={Boolean(nav.next)}
                  position={nav.position}
                  busy={createMut.isPending}
                />
              </div>
            )}

            <div className="p-5 overflow-y-auto grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Mission Title *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mission Type</label>
                <select value={form.missionType} onChange={(e) => setForm({ ...form, missionType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {MISSION_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Or Propose Custom Type</label>
                <input value={form.customType} onChange={(e) => setForm({ ...form, customType: e.target.value, confirmCustomType: true })} placeholder="Optional custom type" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Urgency</label>
                <select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {MISSION_URGENCIES.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {MISSION_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mission Date</label>
                <input type="date" value={form.missionDate} onChange={(e) => setForm({ ...form, missionDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Due Date</label>
                <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>

              {/* Cascading Country -> Province -> District -> City */}
              <div>
                <label className="block text-xs font-semibold mb-1">Country</label>
                <LookupSelect
                  entity="countries"
                  value={form.countryId}
                  onChange={(value) => setForm({ ...form, countryId: value, provinceId: "", districtId: "", cityId: "" })}
                  placeholder="Search country..."
                  emptyLabel="Clear country"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Province</label>
                <LookupSelect
                  entity="provinces"
                  value={form.provinceId}
                  params={form.countryId ? { parentId: form.countryId } : undefined}
                  onChange={(value) => setForm({ ...form, provinceId: value, districtId: "", cityId: "" })}
                  placeholder="Search province..."
                  emptyLabel="Clear province"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">District</label>
                <LookupSelect
                  entity="districts"
                  value={form.districtId}
                  params={form.provinceId ? { parentId: form.provinceId } : undefined}
                  onChange={(value) => setForm({ ...form, districtId: value, cityId: "" })}
                  placeholder="Search district..."
                  emptyLabel="Clear district"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">City</label>
                <LookupSelect
                  entity="cities"
                  value={form.cityId}
                  params={form.districtId ? { parentId: form.districtId } : undefined}
                  onChange={(value) => setForm({ ...form, cityId: value })}
                  placeholder="Search city..."
                  emptyLabel="Clear city"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Area / Mohalla</label>
                <input value={form.areaText} onChange={(e) => setForm({ ...form, areaText: e.target.value })} placeholder="Area name or Other" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Max Helpers</label>
                <input type="number" value={form.maxHelpers} onChange={(e) => setForm({ ...form, maxHelpers: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold sm:col-span-2">
                <input type="checkbox" checked={form.shareOnWebsite} onChange={(e) => setForm({ ...form, shareOnWebsite: e.target.checked })} />
                Share on Public Website (allows helpers to self-join)
              </label>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Instructions / Admin Notes</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="px-6 py-4 border-t bg-slate-50 rounded-b-2xl flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border bg-white text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold">Save Mission</button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Volunteers Modal */}
      {assignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Assign Helpers — {assignModal.title}</h3>
              <button onClick={() => setAssignModal(null)}><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              value={volSearch}
              onChange={(e) => setVolSearch(e.target.value)}
              placeholder="Search volunteers by name, city, skills..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            {volsData?.truncated && (
              <div className="text-[11px] text-slate-500">
                Showing the first {allVols.length} of {volsData.total} volunteers — refine the search to narrow the list.
              </div>
            )}
            <div className="max-h-52 overflow-y-auto border rounded-xl divide-y">
              {allVols.map((v) => {
                const checked = selectedVols.includes(v.id);
                return (
                  <label key={v.id} className="flex items-center gap-3 p-2.5 text-xs hover:bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedVols((prev) =>
                          checked ? prev.filter((id) => id !== v.id) : [...prev, v.id]
                        )
                      }
                    />
                    <div>
                      <div className="font-bold text-slate-900">{v.fullName} ({v.volunteerType})</div>
                      <div className="text-slate-500">{v.city} · {v.skills}</div>
                    </div>
                  </label>
                );
              })}
            </div>
            <input
              value={assignNote}
              onChange={(e) => setAssignNote(e.target.value)}
              placeholder="Role / Dispatch Note..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <button
              onClick={() => assignMut.mutate()}
              disabled={selectedVols.length === 0}
              className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5 inline mr-1" /> Assign {selectedVols.length} Helper(s)
            </button>
          </div>
        </div>
      )}

      {/* View Mission Detail + Results Modal */}
      {viewMission && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-xl">
            <div className="px-5 py-4 border-b flex justify-between items-center">
              <h3 className="font-bold text-slate-900">{viewMission.title}</h3>
              <button onClick={() => setViewMission(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <div className="font-bold text-emerald-900 mb-1.5">Assigned Team ({viewMission.assignments.length})</div>
                <div className="space-y-1.5">
                  {viewMission.assignments.map((a) => (
                    <div key={a.id} className="p-2 rounded-lg bg-slate-50 border flex justify-between">
                      <span><strong>{a.volunteerName}</strong> ({a.volunteerType}) — {a.note || "Assigned"}</span>
                      {a.joinedViaPublic && <span className="text-emerald-700 font-semibold">Public Join</span>}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-bold text-emerald-900 mb-1.5">Field Results & Media ({viewMission.results.length})</div>
                {viewMission.results.length === 0 ? (
                  <div className="text-slate-500">No volunteer reports submitted yet.</div>
                ) : (
                  <div className="space-y-2">
                    {viewMission.results.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg border space-y-1">
                        <div className="flex justify-between font-bold">
                          <span className="uppercase text-emerald-800">{r.outcome}</span>
                          <span>{r.volunteerName} · {r.location}</span>
                        </div>
                        <p className="text-slate-700">{r.feedback}</p>
                        {r.mediaUrls?.length > 0 && (
                          <div className="flex gap-2 pt-1">
                            {r.mediaUrls.map((u, idx) => (
                              <AppImage key={idx} src={u} alt="Mission result" className="h-20 w-28 object-cover rounded border" />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </ErpShell>
  );
}
