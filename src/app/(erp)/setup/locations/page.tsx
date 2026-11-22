"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { Plus, Trash2 } from "lucide-react";

const TABS = [
  { key: "companies", label: "Companies", endpoint: "/api/setup/companies" },
  { key: "countries", label: "Countries", endpoint: "/api/setup/countries" },
  { key: "provinces", label: "Provinces", endpoint: "/api/setup/provinces" },
  { key: "districts", label: "Districts", endpoint: "/api/setup/districts" },
  { key: "cities", label: "Cities", endpoint: "/api/setup/cities" },
  { key: "areas", label: "Areas", endpoint: "/api/setup/areas" },
  { key: "costCenters", label: "Cost Centers / Funds", endpoint: "/api/setup/cost-centers" },
] as const;

export default function SetupLocationsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("costCenters");
  const [form, setForm] = useState<Record<string, string>>({});

  const { data: loc } = useQuery({
    queryKey: ["setup-locations"],
    queryFn: async () => (await fetch("/api/setup/locations")).json(),
  });

  const { data: compData } = useQuery({
    queryKey: ["setup-companies"],
    queryFn: async () => (await fetch("/api/setup/companies")).json(),
  });

  const currentTab = TABS.find((t) => t.key === tab)!;

  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch(currentTab.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["setup-locations"] });
      qc.invalidateQueries({ queryKey: ["setup-companies"] });
      setForm({});
      toast(`${currentTab.label} entry created`);
    },
    onError: (e) => toast((e as Error).message, "error"),
  });

  const deleteItem = async (id: number) => {
    const url =
      tab === "areas"
        ? `/api/setup/areas?id=${id}`
        : `${currentTab.endpoint}/${id}`;
    await fetch(url, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: ["setup-locations"] });
    qc.invalidateQueries({ queryKey: ["setup-companies"] });
    toast("Deleted");
  };

  const rows: Record<string, unknown>[] =
    tab === "companies" ? compData?.rows || [] : loc?.[tab] || [];

  return (
    <ErpShell
      title="Setup & Configuration"
      subtitle="Manage Organization profile, Cost Centers & Cascading Geography (Country → Province → District → City → Area)"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1 bg-white border border-slate-200 rounded-xl p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key);
                setForm({});
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t.key ? "bg-emerald-800 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h3 className="font-bold text-sm text-slate-900">Add to {currentTab.label}</h3>

            {tab === "provinces" && (
              <select required value={form.countryId || ""} onChange={(e) => setForm({ ...form, countryId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm bg-white">
                <option value="">Select Country...</option>
                {(loc?.countries || []).map((c: { id: number; name: string }) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
            )}
            {tab === "districts" && (
              <select required value={form.provinceId || ""} onChange={(e) => setForm({ ...form, provinceId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm bg-white">
                <option value="">Select Province...</option>
                {(loc?.provinces || []).map((p: { id: number; name: string }) => (
                  <option key={p.id} value={String(p.id)}>{p.name}</option>
                ))}
              </select>
            )}
            {tab === "cities" && (
              <select required value={form.districtId || ""} onChange={(e) => setForm({ ...form, districtId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm bg-white">
                <option value="">Select District...</option>
                {(loc?.districts || []).map((d: { id: number; name: string }) => (
                  <option key={d.id} value={String(d.id)}>{d.name}</option>
                ))}
              </select>
            )}
            {tab === "areas" && (
              <select required value={form.cityId || ""} onChange={(e) => setForm({ ...form, cityId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm bg-white">
                <option value="">Select City...</option>
                {(loc?.cities || []).map((c: { id: number; name: string }) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
            )}

            {tab === "costCenters" && (
              <input required placeholder="Code (e.g. CC-EDU)" value={form.code || ""} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
            )}

            <input required placeholder="Name *" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />

            {tab === "countries" && (
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="ISO (PK)" value={form.isoCode || ""} onChange={(e) => setForm({ ...form, isoCode: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
                <input placeholder="Phone (+92)" value={form.phoneCode || ""} onChange={(e) => setForm({ ...form, phoneCode: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              </div>
            )}

            {tab === "companies" && (
              <>
                <input placeholder="Tagline" value={form.tagline || ""} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input placeholder="Reg No" value={form.regNo || ""} onChange={(e) => setForm({ ...form, regNo: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input placeholder="NTN" value={form.ntn || ""} onChange={(e) => setForm({ ...form, ntn: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input placeholder="City" value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
              </>
            )}

            {tab === "costCenters" && (
              <textarea placeholder="Description" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
            )}

            <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              <Plus className="w-4 h-4" /> Add {currentTab.label}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={String(r.id)}>
                    <td className="px-4 py-2.5 font-mono text-slate-500">#{String(r.id)}</td>
                    <td className="px-4 py-2.5 font-bold">{String(r.name)}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {String(r.code || r.isoCode || r.tagline || r.description || "-")}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => deleteItem(Number(r.id))}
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
        </div>
      </div>
    </ErpShell>
  );
}
