"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import LookupSelect from "@/components/LookupSelect";
import ImportModal from "@/components/ImportModal";
import ExportButtons from "@/components/ExportButtons";
import { useToast } from "@/components/Providers";
import { useListQuery } from "@/hooks/use-list-query";
import { GEO_TEMPLATES, type GeoTarget } from "@/lib/geo-templates";
import { Plus, Trash2, Upload, Eye, Pencil, X, Check, Loader2 } from "lucide-react";
import { readJson } from "@/lib/http";
import { printReport, type ExportColumn, type PrintReportOptions } from "@/lib/exports";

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

/** Geography tabs that support CSV import (all five levels). */
const GEO_TABS: GeoTarget[] = ["countries", "provinces", "districts", "cities", "areas"];

const isGeoTab = (key: TabKey): key is TabKey & GeoTarget =>
  (GEO_TABS as string[]).includes(key);

const DETAIL_COLUMN: Record<TabKey, (row: Record<string, unknown>) => string> = {
  companies: (row) => String(row.regNo || row.tagline || row.city || "-"),
  countries: (row) => `${String(row.isoCode || "-")} · ${String(row.phoneCode || "-")}`,
  provinces: (row) =>
    String(row.countryName || `Country #${String(row.countryId ?? "-")}`),
  districts: (row) =>
    String(row.provinceName || `Province #${String(row.provinceId ?? "-")}`),
  cities: (row) =>
    String(row.districtName || `District #${String(row.districtId ?? "-")}`),
  areas: (row) => String(row.cityName || `City #${String(row.cityId ?? "-")}`),
  costCenters: (row) => String(row.code || row.description || "-"),
};

/**
 * Columns used for Excel / CSV / PDF / print of each tab.
 *
 * Parent ids are deliberately left out: the API resolves them to names
 * (`countryName`, `provinceName`, …) so a printed or exported list reads like a
 * document, not like a database dump.
 */
const EXPORT_COLUMNS: Record<TabKey, ExportColumn[]> = {
  companies: [
    { key: "id", label: "ID" },
    { key: "name", label: "Organisation" },
    { key: "tagline", label: "Tagline" },
    { key: "regNo", label: "Registration No" },
    { key: "ntn", label: "NTN" },
    { key: "city", label: "City" },
    { key: "country", label: "Country" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "address", label: "Address" },
  ],
  countries: [
    { key: "id", label: "ID" },
    { key: "name", label: "Country" },
    { key: "isoCode", label: "ISO Code" },
    { key: "phoneCode", label: "Phone Code" },
  ],
  provinces: [
    { key: "id", label: "ID" },
    { key: "name", label: "Province" },
    { key: "countryName", label: "Country" },
  ],
  districts: [
    { key: "id", label: "ID" },
    { key: "name", label: "District" },
    { key: "provinceName", label: "Province" },
  ],
  cities: [
    { key: "id", label: "ID" },
    { key: "name", label: "City" },
    { key: "districtName", label: "District" },
  ],
  areas: [
    { key: "id", label: "ID" },
    { key: "name", label: "Area" },
    { key: "cityName", label: "City" },
  ],
  costCenters: [
    { key: "id", label: "ID" },
    { key: "code", label: "Code" },
    { key: "name", label: "Cost Center / Fund" },
    { key: "description", label: "Description" },
    { key: "active", label: "Active" },
  ],
};

/** Document titles used on printed / PDF output. */
const EXPORT_TITLES: Record<TabKey, string> = {
  companies: "Organisation Profile",
  countries: "Countries",
  provinces: "Provinces",
  districts: "Districts",
  cities: "Cities",
  areas: "Areas",
  costCenters: "Cost Centers / Funds",
};

export default function SetupLocationsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabKey>("costCenters");
  const [form, setForm] = useState<Record<string, string>>({});
  const [importOpen, setImportOpen] = useState(false);
  /** Outcome of the last CSV import, so rejected rows stay visible for fixing. */
  const [importReport, setImportReport] = useState<{
    label: string;
    count: number;
    duplicates: number;
    createdParents: string[];
    failed: Array<{ row: number; reason: string }>;
  } | null>(null);
  /** Row opened in the edit dialog (null = closed). */
  const [editRow, setEditRow] = useState<Record<string, unknown> | null>(null);
  /** Row opened in the read-only view dialog. */
  const [viewRow, setViewRow] = useState<Record<string, unknown> | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});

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

  const updateMut = useMutation({
    mutationFn: async (payload: { id: number; values: Record<string, string> }) => {
      const url =
        tab === "areas"
          ? `${currentTab.endpoint}?id=${payload.id}`
          : `${currentTab.endpoint}/${payload.id}`;
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload.values),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Update failed");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      qc.invalidateQueries({ queryKey: ["lookup"] });
      qc.invalidateQueries({ queryKey: ["lookup-one"] });
      setEditRow(null);
      toast(`${currentTab.label} updated`);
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

  /** Opens the edit dialog pre-filled from a list row. */
  const openEdit = (row: Record<string, unknown>) => {
    const values: Record<string, string> = {};
    for (const [key, value] of Object.entries(row)) {
      if (value === null || value === undefined) continue;
      if (typeof value === "string" || typeof value === "number") {
        values[key] = String(value);
      }
    }
    setEditForm(values);
    setEditRow(row);
  };

  /** Human-readable fields for the view dialog (ids are resolved to names). */
  const viewFields = (row: Record<string, unknown>) => {
    const base: Array<{ label: string; value: string }> = [
      { label: "ID", value: String(row.id ?? "") },
      { label: "Name", value: String(row.name ?? "") },
    ];

    if (tab === "countries") {
      base.push(
        { label: "ISO Code", value: String(row.isoCode ?? "-") },
        { label: "Phone Code", value: String(row.phoneCode ?? "-") }
      );
    }
    if (tab === "provinces") {
      base.push({ label: "Country", value: DETAIL_COLUMN.provinces(row) });
    }
    if (tab === "districts") {
      base.push({ label: "Province", value: DETAIL_COLUMN.districts(row) });
    }
    if (tab === "cities") {
      base.push({ label: "District", value: DETAIL_COLUMN.cities(row) });
    }
    if (tab === "areas") {
      base.push({ label: "City", value: DETAIL_COLUMN.areas(row) });
    }
    if (tab === "costCenters") {
      base.push(
        { label: "Code", value: String(row.code ?? "-") },
        { label: "Description", value: String(row.description ?? "-") }
      );
    }
    if (tab === "companies") {
      base.push(
        { label: "Tagline", value: String(row.tagline ?? "-") },
        { label: "Registration No", value: String(row.regNo ?? "-") },
        { label: "NTN", value: String(row.ntn ?? "-") },
        { label: "City", value: String(row.city ?? "-") },
        { label: "Phone", value: String(row.phone ?? "-") },
        { label: "Email", value: String(row.email ?? "-") }
      );
    }
    return base;
  };

  /**
   * Every matching record (not just the current page) for Excel / CSV / PDF /
   * print, honouring the active tab and the search box.
   */
  const fetchAllRows = async (): Promise<Record<string, unknown>[]> => {
    const params = new URLSearchParams({ all: "1" });
    if (searchInput.trim()) params.set("q", searchInput.trim());
    const res = await fetch(`${currentTab.endpoint}?${params.toString()}`);
    const json = await readJson(res);
    if (!res.ok) throw new Error(json.error || `Could not load ${currentTab.label}.`);
    return (json.rows ?? []) as Record<string, unknown>[];
  };

  const buildPrint = (
    data: Record<string, unknown>[],
    columns: ExportColumn[],
    orientation: "portrait" | "landscape"
  ): PrintReportOptions => ({
    title: EXPORT_TITLES[tab],
    subtitle:
      "Shauoor Welfare Society · Organisation & Locations master data" +
      (searchInput.trim() ? ` · filter: “${searchInput.trim()}”` : ""),
    paper: "A4",
    orientation,
    meta: [
      { label: "Register", value: EXPORT_TITLES[tab] },
      { label: "Records", value: String(data.length) },
      { label: "Printed", value: new Date().toLocaleString() },
      { label: "Table", value: currentTab.label },
    ],
    columns: columns.map((column) => ({ key: column.key, label: column.label })),
    rows: data.map((row) => {
      const record: Record<string, string | number> = {};
      for (const column of columns) {
        const value = row[column.key];
        record[column.key] =
          typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "");
      }
      return record;
    }),
    footerNote:
      "Master data maintained in Setup → Organisation & Locations. Parent geography is shown by name.",
    signatures: ["Prepared by", "Verified by", "Approved by"],
  });

  return (
    <ErpShell
      title="Setup & Configuration"
      subtitle="Manage Organization profile, Cost Centers & Cascading Geography (Country → Province → District → City → Area)"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden md:inline text-[11px] font-semibold text-slate-500">
            {EXPORT_TITLES[tab]}
          </span>
          <ExportButtons
            title={EXPORT_TITLES[tab]}
            filename={`setup-${tab}`}
            columns={EXPORT_COLUMNS[tab]}
            rows={rows}
            fetchRows={fetchAllRows}
            printBuilder={buildPrint}
            appendSchemaColumns={false}
          />
        </div>
      }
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
                {isGeoTab(tab) && (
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
                  <th className="px-4 py-3">
                    {tab === "provinces"
                      ? "Country"
                      : tab === "districts"
                        ? "Province"
                        : tab === "cities"
                          ? "District"
                          : tab === "areas"
                            ? "City"
                            : "Details"}
                  </th>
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
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => setViewRow(row)}
                          title="View"
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEdit(row)}
                          title="Edit"
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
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

      {/* ------------------------------ edit ------------------------------ */}
      {editRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              updateMut.mutate({ id: Number(editRow.id), values: editForm });
            }}
            className="entry-form bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit {currentTab.label.replace(/s$/, "")}
                </h3>
                <p className="text-xs text-slate-500">
                  #{String(editRow.id)} · {String(editRow.name ?? "")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditRow(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto">
              {tab === "provinces" && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Country *
                  </label>
                  <LookupSelect
                    entity="countries"
                    required
                    value={editForm.countryId || ""}
                    onChange={(value) => setEditForm({ ...editForm, countryId: value })}
                    placeholder="Select country..."
                    emptyLabel="Clear country"
                  />
                </div>
              )}
              {tab === "districts" && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Province *
                  </label>
                  <LookupSelect
                    entity="provinces"
                    required
                    value={editForm.provinceId || ""}
                    onChange={(value) => setEditForm({ ...editForm, provinceId: value })}
                    placeholder="Select province..."
                    emptyLabel="Clear province"
                  />
                </div>
              )}
              {tab === "cities" && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    District *
                  </label>
                  <LookupSelect
                    entity="districts"
                    required
                    value={editForm.districtId || ""}
                    onChange={(value) => setEditForm({ ...editForm, districtId: value })}
                    placeholder="Select district..."
                    emptyLabel="Clear district"
                  />
                </div>
              )}
              {tab === "areas" && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    City *
                  </label>
                  <LookupSelect
                    entity="cities"
                    required
                    value={editForm.cityId || ""}
                    onChange={(value) => setEditForm({ ...editForm, cityId: value })}
                    placeholder="Select city..."
                    emptyLabel="Clear city"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Name *
                </label>
                <input
                  required
                  value={editForm.name || ""}
                  onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
                />
              </div>

              {tab === "costCenters" && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Code
                    </label>
                    <input
                      value={editForm.code || ""}
                      onChange={(event) => setEditForm({ ...editForm, code: event.target.value })}
                      placeholder="CC-EDU"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.description || ""}
                      onChange={(event) =>
                        setEditForm({ ...editForm, description: event.target.value })
                      }
                    />
                  </div>
                </>
              )}

              {tab === "countries" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      ISO code
                    </label>
                    <input
                      value={editForm.isoCode || ""}
                      onChange={(event) =>
                        setEditForm({ ...editForm, isoCode: event.target.value })
                      }
                      placeholder="PK"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Phone code
                    </label>
                    <input
                      value={editForm.phoneCode || ""}
                      onChange={(event) =>
                        setEditForm({ ...editForm, phoneCode: event.target.value })
                      }
                      placeholder="+92"
                    />
                  </div>
                </div>
              )}

              {tab === "companies" && (
                <>
                  {[
                    { key: "tagline", label: "Tagline" },
                    { key: "regNo", label: "Registration No" },
                    { key: "ntn", label: "NTN" },
                    { key: "city", label: "City" },
                    { key: "address", label: "Address" },
                    { key: "phone", label: "Phone" },
                    { key: "email", label: "Email" },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {field.label}
                      </label>
                      <input
                        value={editForm[field.key] || ""}
                        onChange={(event) =>
                          setEditForm({ ...editForm, [field.key]: event.target.value })
                        }
                      />
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setEditRow(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMut.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold disabled:opacity-60"
              >
                {updateMut.isPending ? (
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

      {/* ------------------------------ view ------------------------------ */}
      {viewRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full max-h-[85vh] flex flex-col">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {String(viewRow.name ?? "")}
                </h3>
                <p className="text-xs text-slate-500">{currentTab.label}</p>
              </div>
              <button
                onClick={() => setViewRow(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              <dl className="divide-y divide-slate-100 text-xs">
                {viewFields(viewRow).map((field) => (
                  <div key={field.label} className="grid grid-cols-3 gap-2 py-2">
                    <dt className="text-slate-500 font-semibold">{field.label}</dt>
                    <dd className="col-span-2 text-slate-800 break-words">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
              <button
                onClick={() => {
                  const row = viewRow;
                  setViewRow(null);
                  if (row) openEdit(row);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {importReport && (
        <div className="fixed inset-x-0 bottom-4 z-40 px-4">
          <div className="mx-auto max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-2xl">
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-900">
                Import result · {importReport.label}: {importReport.count} imported
                {importReport.duplicates > 0 ? ` · ${importReport.duplicates} already existed` : ""}
                {importReport.failed.length - importReport.duplicates > 0
                  ? ` · ${importReport.failed.length - importReport.duplicates} failed`
                  : ""}
                {importReport.createdParents.length > 0
                  ? ` · ${importReport.createdParents.length} parent(s) created`
                  : ""}
              </div>
              <button onClick={() => setImportReport(null)} className="p-1 rounded hover:bg-slate-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {importReport.failed.length > 0 && (
              <div className="max-h-40 overflow-y-auto px-4 py-2 space-y-1 text-[11px] text-slate-700">
                {importReport.failed.slice(0, 20).map((failure, index) => (
                  <div key={`${failure.row}-${index}`} className="flex gap-2">
                    <span className="font-mono text-slate-400 w-14 shrink-0">row {failure.row}</span>
                    <span>{failure.reason}</span>
                  </div>
                ))}
                {importReport.failed.length > 20 && (
                  <div className="text-slate-500">
                    …and {importReport.failed.length - 20} more row messages.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {isGeoTab(tab) && (
        <ImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          title={`${GEO_TEMPLATES[tab].label} — CSV import`}
          hint={GEO_TEMPLATES[tab].hint}
          templateColumns={GEO_TEMPLATES[tab].columns}
          sampleRow={GEO_TEMPLATES[tab].sampleRow}
          supportsParentCreation
          onUpload={async (importRows, options) => {
            const res = await fetch(currentTab.endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                importRows,
                createMissingParents: options.createMissingParents,
                firstDataRow: options.firstDataRow,
              }),
            });
            const json = await readJson(res);
            if (!res.ok) throw new Error(json.error || "Import failed");

            qc.invalidateQueries({ queryKey: ["list"] });
            qc.invalidateQueries({ queryKey: ["lookup"] });
            qc.invalidateQueries({ queryKey: ["lookup-one"] });

            const imported = Number(json.count ?? 0);
            const duplicates = Number(json.duplicates?.length ?? 0);
            const failures: Array<{ row: number; reason: string }> = Array.isArray(json.failed)
              ? json.failed
              : [];
            const createdParents: string[] = Array.isArray(json.createdParents)
              ? json.createdParents
              : [];

            setImportReport({
              label: currentTab.label,
              count: imported,
              duplicates,
              createdParents,
              failed: [...failures, ...(json.duplicates ?? [])],
            });

            if (imported === 0) {
              toast(
                failures.length > 0
                  ? `Nothing imported — ${failures[0].reason}` +
                      (failures.length > 1 ? ` (+${failures.length - 1} more row errors)` : "")
                  : duplicates > 0
                    ? `Nothing imported — all ${duplicates} row(s) already exist.`
                    : "Nothing imported.",
                "error"
              );
              return;
            }

            toast(
              `Imported ${imported} ${currentTab.label.toLowerCase()}` +
                (duplicates > 0 ? ` · ${duplicates} already existed` : "") +
                (failures.length > 0 ? ` · ${failures.length} failed` : "") +
                (createdParents.length > 0
                  ? ` · created ${createdParents.slice(0, 3).join(", ")}`
                  : "")
            );
          }}
        />
      )}
    </ErpShell>
  );
}
