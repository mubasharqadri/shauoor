"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import ImportModal from "@/components/ImportModal";
import { useToast } from "@/components/Providers";
import { useListQuery } from "@/hooks/use-list-query";
import { Plus, Trash2, Upload } from "lucide-react";
import { readJson } from "@/lib/http";

const TABS = [
  { key: "companies", label: "Companies", endpoint: "/api/setup/companies", deleteViaQuery: false },
  { key: "countries", label: "Countries", endpoint: "/api/setup/countries", deleteViaQuery: false },
  { key: "provinces", label: "Provinces", endpoint: "/api/setup/provinces", deleteViaQuery: false },
  { key: "districts", label: "Districts", endpoint: "/api/setup/districts", deleteViaQuery: false },
  { key: "cities", label: "Cities", endpoint: "/api/setup/cities", deleteViaQuery: false },
  { key: "areas", label: "Areas", endpoint: "/api/setup/areas", deleteViaQuery: true },
  {
    key: "costCenters",
    label: "Cost Centers / Funds",
    endpoint: "/api/setup/cost-centers",
    deleteViaQuery: false,
  },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/**
 * CSV columns per geography tab. The parent may be given by name or id, so a
 * plain `Punjab, Pakistan` sheet imports without looking up numeric ids.
 */
const IMPORT_SETUP: Partial<
  Record<TabKey, { columns: Array<{ key: string; label: string }>; sample: Record<string, unknown> }>
> = {
  provinces: {
    columns: [
      { key: "name", label: "Province Name" },
      { key: "country", label: "Country (name / ISO code / id)" },
    ],
    sample: { name: "Punjab", country: "Pakistan" },
  },
  districts: {
    columns: [
      { key: "name", label: "District Name" },
      { key: "province", label: "Province (name / id)" },
    ],
    sample: { name: "Lahore", province: "Punjab" },
  },
  areas: {
    columns: [
      { key: "name", label: "Area Name" },
      { key: "city", label: "City (name / id)" },
    ],
    sample: { name: "Johar Town", city: "Lahore" },
  },
};

const DETAIL_COLUMN: Record<TabKey, (row: Record<string, unknown>) => string> = {
  companies: (row) => String(row.regNo || row.tagline || row.city || "-"),
  countries: (row) => `${String(row.isoCode || "-")} · ${String(row.phoneCode || "-")}`,
  provinces: (row) => `Country #${String(row.countryId ?? "-")}`,
  districts: (row) => `Province #${String(row.provinceId ?? "-")}`,
  cities: (row) => `District #${String(row.districtId ?? "-")}`,
  areas: (row) => `City #${String(row.cityId ?? "-")}`,
  costCenters: (row) => String(row.code || row.description || "-"),
};

export default function SetupLocationsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabKey>("costCenters");
  const [form, setForm] = useState<Record<string, string>>({});
  const [importOpen, setImportOpen] = useState(false);

  const currentTab = TABS.find((entry) => entry.key === tab) ?? TABS[0];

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
    refresh,
  } = useListQuery<Record<string, unknown>>({
    url: currentTab.endpoint,
    pageSize: 50,
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch(currentTab.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      qc.invalidateQueries({ queryKey: ["lookup"] });
      qc.invalidateQueries({ queryKey: ["lookup-one"] });
      setForm({});
      toast(`${currentTab.label} entry created`);
    },
    onError: (e) => toast((e as Error).message, "error"),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: number) => {
      const url = currentTab.deleteViaQuery
        ? `${currentTab.endpoint}?id=${id}`
        : `${currentTab.endpoint}/${id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        const json = await readJson(res).catch(() => ({}));
        throw new Error(json.error || "Delete failed");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      qc.invalidateQueries({ queryKey: ["lookup"] });
      qc.invalidateQueries({ queryKey: ["lookup-one"] });
      if (rows.length === 1 && page > 1) setPage(page - 1);
      toast("Deleted");
    },
    onError: (e) => toast((e as Error).message, "error"),
  });

  return (
    <ErpShell
      title="Setup & Configuration"
      subtitle="Manage Organization profile, Cost Centers & Cascading Geography (Country → Province → District → City → Area)"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1 bg-white border border-slate-200 rounded-xl p-1">
          {TABS.map((entry) => (
            <button
              key={entry.key}
              onClick={() => {
                setTab(entry.key);
                setForm({});
                setSearch("");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === entry.key
                  ? "bg-emerald-800 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              createMut.mutate();
            }}
            className="entry-form lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 h-fit"
          >
            <h3 className="font-bold text-sm text-slate-900">Add to {currentTab.label}</h3>

            {tab === "provinces" && (
              <LookupSelect
                entity="countries"
                required
                value={form.countryId || ""}
                onChange={(value) => setForm({ ...form, countryId: value })}
                placeholder="Select Country..."
                emptyLabel="Clear country"
              />
            )}
            {tab === "districts" && (
              <LookupSelect
                entity="provinces"
                required
                value={form.provinceId || ""}
                onChange={(value) => setForm({ ...form, provinceId: value })}
                placeholder="Select Province..."
                emptyLabel="Clear province"
              />
            )}
            {tab === "cities" && (
              <LookupSelect
                entity="districts"
                required
                value={form.districtId || ""}
                onChange={(value) => setForm({ ...form, districtId: value })}
                placeholder="Select District..."
                emptyLabel="Clear district"
              />
            )}
            {tab === "areas" && (
              <LookupSelect
                entity="cities"
                required
                value={form.cityId || ""}
                onChange={(value) => setForm({ ...form, cityId: value })}
                placeholder="Select City..."
                emptyLabel="Clear city"
              />
            )}

            {tab === "costCenters" && (
              <input
                required
                placeholder="Code (e.g. CC-EDU)"
                value={form.code || ""}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            )}

            <input
              required
              placeholder="Name *"
              value={form.name || ""}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />

            {tab === "countries" && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="ISO (PK)"
                  value={form.isoCode || ""}
                  onChange={(event) => setForm({ ...form, isoCode: event.target.value })}
                  className="rounded-lg border px-3 py-2 text-sm"
                />
                <input
                  placeholder="Phone (+92)"
                  value={form.phoneCode || ""}
                  onChange={(event) => setForm({ ...form, phoneCode: event.target.value })}
                  className="rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            )}

            {tab === "companies" && (
              <>
                <input
                  placeholder="Tagline"
                  value={form.tagline || ""}
                  onChange={(event) => setForm({ ...form, tagline: event.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                <input
                  placeholder="Reg No"
                  value={form.regNo || ""}
                  onChange={(event) => setForm({ ...form, regNo: event.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                <input
                  placeholder="NTN"
                  value={form.ntn || ""}
                  onChange={(event) => setForm({ ...form, ntn: event.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                <input
                  placeholder="City"
                  value={form.city || ""}
                  onChange={(event) => setForm({ ...form, city: event.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </>
            )}

            {tab === "costCenters" && (
              <textarea
                placeholder="Description"
                value={form.description || ""}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            )}

            <button
              type="submit"
              disabled={createMut.isPending}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold disabled:opacity-60"
            >
              <Plus className="w-4 h-4" /> Add {currentTab.label}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-600">
                {total.toLocaleString()} {currentTab.label.toLowerCase()} record(s)
              </span>
              <div className="flex items-center gap-2">
                {IMPORT_SETUP[tab] && (
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import CSV
                  </button>
                )}
                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={`Search ${currentTab.label.toLowerCase()}...`}
                  className="h-9 w-56 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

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
                {error ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-rose-600">
                      {error}
                      <button onClick={refresh} className="ml-2 underline font-semibold">
                        Retry
                      </button>
                    </td>
                  </tr>
                ) : isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      Loading {currentTab.label.toLowerCase()}...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No records match this search.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={String(row.id)}>
                      <td className="px-4 py-2.5 font-mono text-slate-500">#{String(row.id)}</td>
                      <td className="px-4 py-2.5 font-bold">{String(row.name)}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {DETAIL_COLUMN[tab](row)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete "${String(row.name)}" from ${currentTab.label}?`
                              )
                            ) {
                              deleteMut.mutate(Number(row.id));
                            }
                          }}
                          disabled={deleteMut.isPending}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-50"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {total > 0 && (
              <Pagination
                total={total}
                page={page}
                pageSize={pageSize}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                isLoading={isFetching}
                itemLabel="records"
              />
            )}
          </div>
        </div>
      </div>

      {IMPORT_SETUP[tab] && (
        <ImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          title={currentTab.label}
          templateColumns={IMPORT_SETUP[tab]!.columns}
          sampleRow={IMPORT_SETUP[tab]!.sample}
          onUpload={async (importRows) => {
            const res = await fetch(currentTab.endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ importRows }),
            });
            const json = await readJson(res);
            if (!res.ok) throw new Error(json.error || "Import failed");
            qc.invalidateQueries({ queryKey: ["list"] });
            qc.invalidateQueries({ queryKey: ["lookup"] });
            qc.invalidateQueries({ queryKey: ["lookup-one"] });
            toast(
              `Imported ${json.count} ${currentTab.label.toLowerCase()}` +
                (json.skipped ? ` · ${json.skipped} skipped` : "") +
                (json.failed?.length ? ` · first issue: ${json.failed[0].reason}` : "")
            );
          }}
        />
      )}
    </ErpShell>
  );
}
