"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "./ErpShell";
import ExportButtons from "./ExportButtons";
import Pagination from "./Pagination";
import ImportModal from "./ImportModal";
import CnicNadraInput from "./CnicNadraInput";
import EntrySuccessActions from "./EntrySuccessActions";
import AreaSelect from "./AreaSelect";
import LookupSelect from "./LookupSelect";
import { useToast } from "./Providers";
import {
  printPersonForm,
  personFieldValue,
  fkLabelKey,
  type ExportColumn,
  type PersonPrintEntry,
} from "@/lib/exports";
import { useListQuery } from "@/hooks/use-list-query";
import {
  Plus,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Search,
  Eye,
  Trash2,
  History,
  Printer,
  Upload,
  X,
  Check,
  Loader2,
  ImagePlus,
  Sparkles,
} from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export interface FieldDef {
  key: string;
  label: string;
  type:
    | "text"
    | "number"
    | "date"
    | "email"
    | "password"
    | "textarea"
    | "select"
    | "checkbox"
    | "photo"
    | "cnicNadra"
    | "membership"
    | "country"
    | "province"
    | "district"
    | "city"
    | "area"
    | "lookup"
    | "jsonList";
  required?: boolean;
  options?: Array<string | { value: string; label: string }>;
  placeholder?: string;
  colSpan?: 1 | 2;
  /**
   * `type: "lookup"` — searchable dropdown backed by `/api/options?entity=…`.
   * The chosen id is stored in `key`; the readable label is also copied into
   * `lookupLabelKey` (if given) so lists/exports/prints show a name, not an id.
   */
  lookupEntity?: string;
  lookupLabelKey?: string;
  lookupPlaceholder?: string;
  subFields?: Array<{ key: string; label: string; placeholder?: string }>;
}

export interface FormSection {
  title: string;
  fields: FieldDef[];
}

export interface ColumnDef {
  key: string;
  label: string;
  render?: (val: unknown, row: Record<string, unknown>) => React.ReactNode;
}

export interface CrudPageConfig {
  title: string;
  subtitle?: string;
  module: string;
  /**
   * Table registry key (see `src/lib/table-schema.ts`). Drives the CSV import
   * template and the exports so they contain **every** column of the table.
   */
  tableKey?: string;
  apiUrl: string;
  columns: ColumnDef[];
  sections: FormSection[];
  searchPlaceholder?: string;
  filterOptions?: { key: string; label: string; options: string[] }[];
  personPrintKind?: "Donor" | "Donee";
  membershipSuggestUrl?: string;
  importSample?: Record<string, unknown>;
  defaultValues?: Record<string, unknown>;
}


export default function CrudPage({ config }: { config: CrudPageConfig }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [viewRow, setViewRow] = useState<Record<string, unknown> | null>(null);
  const [historyRow, setHistoryRow] = useState<Record<string, unknown> | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [dupWarning, setDupWarning] = useState<string>("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  // Last saved record: keeps the entry form open with the "+ New / Print / PDF /
  // Previous / Next" bar instead of bouncing the user back to the list.
  const [savedRecord, setSavedRecord] = useState<Record<string, unknown> | null>(null);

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
    filters,
    setFilter,
    setPage,
    setPageSize,
    fetchAllRows,
    refresh,
  } = useListQuery<Record<string, unknown>>({
    url: config.apiUrl,
    pageSize: 25,
  });

  const { data: historyData, isLoading: historyLoading } = useQuery<{
    rows: Array<{
      id: number;
      userName: string;
      action: string;
      summary: string;
      createdAt: string;
      changes: Record<string, { old: unknown; new: unknown }>;
    }>;
  }>({
    queryKey: ["audit-history", config.module, historyRow?.id],
    enabled: Boolean(historyRow?.id),
    queryFn: async () => {
      const res = await fetch(
        `/api/audit/history?module=${config.module}&recordId=${historyRow?.id}`
      );
      return readJson(res);
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const url = editingId ? `${config.apiUrl}/${editingId}` : config.apiUrl;
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Save failed");
      return json;
    },
    onSuccess: (json: Record<string, unknown>, payload: Record<string, unknown>) => {
      queryClient.invalidateQueries({ queryKey: ["list", config.apiUrl] });
      queryClient.invalidateQueries({ queryKey: [config.apiUrl] });
      toast(editingId ? "Record updated successfully" : "Record created successfully");

      // Stay on the entry screen: show the saved record with print/new/nav actions.
      const saved = (json?.row as Record<string, unknown>) ?? payload;
      setSavedRecord(saved);
      if (saved && saved.id !== undefined && saved.id !== null && saved.id !== "") {
        setEditingId(Number(saved.id));
      }
      setFormData((prev) => ({ ...prev, ...saved }));
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`${config.apiUrl}/${id}`, { method: "DELETE" });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Delete failed");
      return json;
    },
    onSuccess: () => {
      toast("Record deleted");
      // Step back a page when the last row of the current page was removed.
      if (rows.length === 1 && page > 1) setPage(page - 1);
      queryClient.invalidateQueries({ queryKey: ["list", config.apiUrl] });
      queryClient.invalidateQueries({ queryKey: [config.apiUrl] });
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    },
  });

  const openCreate = () => {
    setEditingId(null);
    setSavedRecord(null);
    setDupWarning("");
    setFormData({ ...(config.defaultValues || {}) });
    setModalOpen(true);
  };

  const openEdit = (row: Record<string, unknown>) => {
    setEditingId(Number(row.id));
    setSavedRecord(null);
    setDupWarning("");
    setFormData({ ...row });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSavedRecord(null);
  };

  /** Neighbouring records of the saved one, for the Previous / Next buttons. */
  const savedIndex = savedRecord
    ? rows.findIndex((row) => Number(row.id) === Number(savedRecord.id))
    : -1;
  const previousRow = savedIndex > 0 ? rows[savedIndex - 1] : null;
  const nextRow =
    savedIndex >= 0 && savedIndex < rows.length - 1 ? rows[savedIndex + 1] : null;

  const openRowInForm = (row: Record<string, unknown>) => {
    setEditingId(Number(row.id));
    setDupWarning("");
    setFormData({ ...row });
    setSavedRecord(row);
  };

  /** Label / value pairs of the saved record, used by Print and PDF. */
  const savedFields = savedRecord
    ? config.sections
        .flatMap((section) => section.fields)
        .filter((field) => field.type !== "password" && field.type !== "photo")
        .map((field) => {
          const raw = savedRecord[field.key];
          const resolved = personFieldValue(savedRecord, field.key);
          const value = Array.isArray(raw)
            ? `${raw.length} item(s)`
            : typeof raw === "boolean"
            ? raw
              ? "Yes"
              : "No"
            : resolved === ""
            ? "-"
            : resolved;
          return { label: field.label, value };
        })
    : [];

  // The print window's toolbar can ask us to open a record in the edit form.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; id?: unknown } | null;
      if (event.origin!==window.location.origin || !data || data.type !== "shauoor:print-edit") return;
      const id = Number(data.id);
      if (!Number.isFinite(id)) return;
      const row =
        rows.find((item) => Number(item.id) === id) ??
        (savedRecord && Number(savedRecord.id) === id ? savedRecord : null);
      if (!row) return;
      setEditingId(id);
      setDupWarning("");
      setFormData({ ...row });
      setSavedRecord(row);
      setViewRow(null);
      setModalOpen(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [rows, savedRecord]);

  const handleSuggestMembership = async (fieldKey: string) => {
    if (!config.membershipSuggestUrl) return;
    const res = await fetch(config.membershipSuggestUrl);
    const json = await readJson(res);
    if (json.suggested) {
      setFormData((p) => ({ ...p, [fieldKey]: json.suggested }));
      setDupWarning("");
    }
  };

  const checkMembershipDup = async (val: string) => {
    if (!config.membershipSuggestUrl || !val || editingId) return;
    const res = await fetch(
      `${config.membershipSuggestUrl}?check=${encodeURIComponent(val)}`
    );
    const json = await readJson(res);
    setDupWarning(json.exists ? `Warning: "${val}" already exists.` : "");
  };

  const handlePhotoUpload = async (fieldKey: string, file: File) => {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await readJson(res);
      if (res.ok && json.url) {
        setFormData((p) => ({ ...p, [fieldKey]: json.url }));
        toast("Photo uploaded");
      } else {
        toast(json.error || "Upload failed", "error");
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Foreign keys export the related **name** when the API sent it alongside
  // the id, so spreadsheets never carry "Country 1"-style numbers.
  const sampleRow = rows[0] ?? {};
  const exportCols: ExportColumn[] = config.columns.map((c) => {
    const labelKey = fkLabelKey(sampleRow, c.key);
    return { key: labelKey || c.key, label: c.label };
  });

  const handlePrintPerson = (row: Record<string, unknown>) => {
    if (!config.personPrintKind) return;
    const index = rows.findIndex((item) => Number(item.id) === Number(row.id));
    const entries: PersonPrintEntry[] = [];
    if (index > 0) {
      entries.push({ record: rows[index - 1], position: `${index} of ${rows.length}` });
    }
    entries.push({
      record: row,
      position: index >= 0 ? `${index + 1} of ${rows.length}` : "1 of 1",
    });
    if (index >= 0 && index < rows.length - 1) {
      entries.push({ record: rows[index + 1], position: `${index + 2} of ${rows.length}` });
    }

    printPersonForm(
      config.personPrintKind,
      entries,
      config.sections.map((s) => ({
        title: s.title,
        fields: s.fields
          .filter((f) => f.type !== "photo" && f.type !== "password")
          .map((f) => ({ label: f.label, key: f.key })),
      })),
      { editable: true, startIndex: index > 0 ? 1 : 0 }
    );
  };

  const renderField = (field: FieldDef) => {
    const val = formData[field.key];
    const setVal = (v: unknown) =>
      setFormData((prev) => ({ ...prev, [field.key]: v }));

    if (field.type === "checkbox") {
      return (
        <label className="flex items-center gap-2.5 pt-6 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(val)}
            onChange={(e) => setVal(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
          />
          <span className="text-sm font-medium text-slate-800">{field.label}</span>
        </label>
      );
    }

    if (field.type === "textarea") {
      return (
        <textarea
          rows={3}
          required={field.required}
          value={String(val ?? "")}
          onChange={(e) => setVal(e.target.value)}
          placeholder={field.placeholder}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
        />
      );
    }

    if (field.type === "select") {
      return (
        <select
          required={field.required}
          value={String(val ?? "")}
          onChange={(e) => setVal(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-700 focus:outline-none"
        >
          <option value="">Select {field.label}...</option>
          {(field.options || []).map((opt) => {
            const optVal = typeof opt === "string" ? opt : opt.value;
            const optLbl = typeof opt === "string" ? opt : opt.label;
            return (
              <option key={optVal} value={optVal}>
                {optLbl}
              </option>
            );
          })}
        </select>
      );
    }

    if (field.type === "lookup") {
      const labelKey = field.lookupLabelKey;
      return (
        <LookupSelect
          entity={field.lookupEntity || ""}
          value={val ? String(val) : ""}
          initialLabel={labelKey ? String(formData[labelKey] ?? "") : ""}
          onChange={(value) =>
            setFormData((p) => {
              const next: Record<string, unknown> = { ...p, [field.key]: value };
              if (labelKey && !value) next[labelKey] = "";
              return next;
            })
          }
          onSelect={(option) => {
            if (!labelKey) return;
            setFormData((p) => ({ ...p, [labelKey]: option ? option.label : "" }));
          }}
          placeholder={field.lookupPlaceholder || `Search ${field.label.toLowerCase()}...`}
          emptyLabel={`Clear ${field.label.toLowerCase()}`}
          required={field.required}
        />
      );
    }

    if (field.type === "country") {
      return (
        <LookupSelect
          entity="countries"
          value={val ? String(val) : ""}
          onChange={(value) =>
            setFormData((p) => ({
              ...p,
              [field.key]: value,
              provinceId: "",
              districtId: "",
              cityId: "",
              areaId: "",
            }))
          }
          placeholder="Search country..."
          emptyLabel="Clear country"
        />
      );
    }

    if (field.type === "province") {
      return (
        <LookupSelect
          entity="provinces"
          value={val ? String(val) : ""}
          params={formData.countryId ? { parentId: String(formData.countryId) } : undefined}
          onChange={(value) =>
            setFormData((p) => ({
              ...p,
              [field.key]: value,
              districtId: "",
              cityId: "",
              areaId: "",
            }))
          }
          placeholder="Search province..."
          emptyLabel="Clear province"
        />
      );
    }

    if (field.type === "district") {
      return (
        <LookupSelect
          entity="districts"
          value={val ? String(val) : ""}
          params={formData.provinceId ? { parentId: String(formData.provinceId) } : undefined}
          onChange={(value) =>
            setFormData((p) => ({
              ...p,
              [field.key]: value,
              cityId: "",
              areaId: "",
            }))
          }
          placeholder="Search district..."
          emptyLabel="Clear district"
        />
      );
    }

    if (field.type === "city") {
      return (
        <LookupSelect
          entity="cities"
          value={val ? String(val) : ""}
          params={formData.districtId ? { parentId: String(formData.districtId) } : undefined}
          onChange={(value) =>
            setFormData((p) => ({
              ...p,
              [field.key]: value,
              areaId: "",
            }))
          }
          placeholder="Search city..."
          emptyLabel="Clear city"
        />
      );
    }

    if (field.type === "area") {
      return (
        <AreaSelect
          cityId={formData.cityId as string}
          value={val as string}
          onChange={(v) => setVal(v)}
          required={field.required}
        />
      );
    }

    if (field.type === "cnicNadra") {
      return (
        <CnicNadraInput
          value={String(val ?? "")}
          onChange={(v) => setVal(v)}
          onVerified={(info) => {
            setFormData((prev) => ({
              ...prev,
              nadraVerified: info.nadraVerified,
              ...(info.fullName && !prev.fullName ? { fullName: info.fullName } : {}),
              ...(info.fatherHusbandGuardian && !prev.fatherHusbandGuardian
                ? { fatherHusbandGuardian: info.fatherHusbandGuardian }
                : {}),
              ...(info.dob && !prev.dob ? { dob: info.dob } : {}),
              ...(info.gender ? { gender: info.gender } : {}),
              ...(info.currentAddress && !prev.currentAddress
                ? { currentAddress: info.currentAddress }
                : {}),
            }));
          }}
        />
      );
    }

    if (field.type === "membership") {
      return (
        <div className="space-y-1">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={String(val ?? "")}
              onChange={(e) => {
                setVal(e.target.value);
                checkMembershipDup(e.target.value);
              }}
              placeholder={field.placeholder || "e.g. DNR-0007"}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
            />
            {config.membershipSuggestUrl && (
              <button
                type="button"
                onClick={() => handleSuggestMembership(field.key)}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" /> Suggest
              </button>
            )}
          </div>
          {dupWarning && (
            <div className="text-[11px] font-medium text-rose-600">{dupWarning}</div>
          )}
        </div>
      );
    }

    if (field.type === "photo") {
      return (
        <div className="flex items-center gap-3">
          {val ? (
            <AppImage
              src={String(val)}
              alt="Preview"
              className="w-14 h-14 rounded-xl object-cover border border-slate-200"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
              <ImagePlus className="w-5 h-5" />
            </div>
          )}
          <div className="flex-1 space-y-1">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePhotoUpload(field.key, file);
              }}
              className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-800 hover:file:bg-emerald-100"
            />
            {uploadingPhoto && (
              <div className="text-[11px] text-emerald-700">Uploading photo...</div>
            )}
          </div>
        </div>
      );
    }

    if (field.type === "jsonList") {
      const listVal = Array.isArray(val) ? (val as Array<Record<string, string>>) : [];
      const subFields = field.subFields || [];
      return (
        <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
          {listVal.map((item, idx) => (
            <div key={idx} className="flex flex-wrap gap-2 items-center bg-white p-2 rounded-lg border border-slate-200">
              {subFields.map((sf) => (
                <input
                  key={sf.key}
                  type="text"
                  value={item[sf.key] || ""}
                  onChange={(e) => {
                    const updated = [...listVal];
                    updated[idx] = { ...updated[idx], [sf.key]: e.target.value };
                    setVal(updated);
                  }}
                  placeholder={sf.label}
                  className="flex-1 min-w-[110px] rounded border border-slate-300 px-2 py-1 text-xs"
                />
              ))}
              <button
                type="button"
                onClick={() => {
                  const updated = listVal.filter((_, i) => i !== idx);
                  setVal(updated);
                }}
                className="p-1 rounded text-rose-600 hover:bg-rose-50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const blank: Record<string, string> = {};
              subFields.forEach((sf) => (blank[sf.key] = ""));
              setVal([...listVal, blank]);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
          >
            <Plus className="w-3.5 h-3.5" /> Add {field.label} Row
          </button>
        </div>
      );
    }

    return (
      <input
        type={field.type}
        required={field.required}
        value={String(val ?? "")}
        onChange={(e) => setVal(e.target.value)}
        placeholder={field.placeholder}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
      />
    );
  };

  return (
    <ErpShell
      title={config.title}
      subtitle={config.subtitle}
      actions={
        <div className="flex items-center gap-2">
          {config.importSample && (
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="w-3.5 h-3.5" /> Import CSV
            </button>
          )}
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add New
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={config.searchPlaceholder || `Search ${config.title.toLowerCase()}...`}
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            {(config.filterOptions || []).map((fo) => (
              <select
                key={fo.key}
                value={filters[fo.key] || ""}
                onChange={(e) => setFilter(fo.key, e.target.value)}
                className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs bg-white text-slate-700"
              >
                <option value="">All {fo.label}</option>
                {fo.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ))}
          </div>

          <ExportButtons
            title={config.title}
            filename={config.title.toLowerCase().replace(/\s+/g, "-")}
            table={config.tableKey}
            columns={exportCols}
            pdfColumns={exportCols}
            printColumns={exportCols}
            rows={rows}
            fetchRows={fetchAllRows}
          />
        </div>

        {/* Table Card with sticky visible horizontal scroll */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600">
              {error}
              <button
                onClick={refresh}
                className="ml-2 underline font-semibold hover:text-rose-800"
              >
                Retry
              </button>
            </div>
          ) : isLoading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-sm font-semibold text-slate-700">
                No {config.title.toLowerCase()} found
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Adjust your filters or click &ldquo;Add New&rdquo; to create your first record.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <tr>
                    {config.columns.map((c) => (
                      <th key={c.key} className="px-4 py-3 font-semibold">
                        {c.label}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right font-semibold sticky right-0 bg-slate-50">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr
                      key={String(row.id)}
                      className="hover:bg-emerald-50/30 transition"
                    >
                      {config.columns.map((c) => (
                        <td key={c.key} className="px-4 py-3 text-slate-800">
                          {c.render
                            ? c.render(row[c.key], row)
                            : String(row[c.key] ?? "-")}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right sticky right-0 bg-white">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setViewRow(row)}
                            title="View Details"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEdit(row)}
                            title="Edit"
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setHistoryRow(row)}
                            title="Change History"
                            className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          {config.personPrintKind && (
                            <button
                              onClick={() => handlePrintPerson(row)}
                              title="Print Registration Form"
                              className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete ${config.title} record #${row.id}?`
                                )
                              ) {
                                deleteMutation.mutate(Number(row.id));
                              }
                            }}
                            title="Delete"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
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
              itemLabel={config.title.toLowerCase()}
            />
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate(formData);
            }}
            className="entry-form bg-white rounded-2xl shadow-xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? `Edit ${config.title}` : `New ${config.title}`}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedRecord && (
              <div className="px-4 pt-3">
                <EntrySuccessActions
                  title={`${config.title} ${String(savedRecord.id ?? "")}`}
                  summary={`${config.title} #${String(savedRecord.id ?? "")} saved`}
                  fields={savedFields}
                  onNew={openCreate}
                  onClose={closeModal}
                  onPrint={
                    config.personPrintKind
                      ? () => handlePrintPerson(savedRecord)
                      : undefined
                  }
                  onPrev={previousRow ? () => openRowInForm(previousRow) : undefined}
                  onNext={nextRow ? () => openRowInForm(nextRow) : undefined}
                  hasPrev={Boolean(previousRow)}
                  hasNext={Boolean(nextRow)}
                  position={
                    savedIndex >= 0 ? `${savedIndex + 1} of ${rows.length}` : undefined
                  }
                  busy={saveMutation.isPending}
                />
              </div>
            )}

            <div className="p-5 overflow-y-auto space-y-3">
              {config.sections.map((sec) => (
                <div key={sec.title} className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 border-b border-emerald-100 pb-1.5">
                    {sec.title}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5">
                    {sec.fields.map((field) => (
                      <div
                        key={field.key}
                        className={field.colSpan === 2 ? "md:col-span-2" : ""}
                      >
                        {field.type !== "checkbox" && (
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {field.label}
                            {field.required && (
                              <span className="text-rose-600 ml-0.5">*</span>
                            )}
                          </label>
                        )}
                        {renderField(field)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 disabled:opacity-60"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                {editingId ? "Save Changes" : "Create Record"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Modal */}
      {viewRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {config.title} Details #{String(viewRow.id)}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {(() => {
                  const viewIndex = rows.findIndex(
                    (row) => Number(row.id) === Number(viewRow.id)
                  );
                  const prev = viewIndex > 0 ? rows[viewIndex - 1] : null;
                  const next =
                    viewIndex >= 0 && viewIndex < rows.length - 1 ? rows[viewIndex + 1] : null;
                  return (
                    <>
                      <button
                        type="button"
                        disabled={!prev}
                        onClick={() => prev && setViewRow(prev)}
                        title="Previous record"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Previous
                      </button>
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {viewIndex >= 0 ? `${viewIndex + 1} of ${rows.length}` : "—"}
                      </span>
                      <button
                        type="button"
                        disabled={!next}
                        onClick={() => next && setViewRow(next)}
                        title="Next record"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = viewRow;
                          setViewRow(null);
                          setEditingId(Number(target.id));
                          setDupWarning("");
                          setFormData({ ...target });
                          setSavedRecord(null);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-emerald-800 text-xs font-semibold hover:bg-emerald-50"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                    </>
                  );
                })()}
                {config.personPrintKind && (
                  <button
                    onClick={() => handlePrintPerson(viewRow)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Form
                  </button>
                )}
                <button
                  onClick={() => setViewRow(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {config.sections.map((sec) => (
                <div key={sec.title} className="border border-slate-200 rounded-xl p-3.5">
                  <div className="text-xs font-bold text-emerald-800 mb-2">
                    {sec.title}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {sec.fields
                      .filter((f) => f.type !== "password")
                      .map((f) => {
                        const raw = viewRow[f.key];
                        const display = Array.isArray(raw)
                          ? `${raw.length} item(s)`
                          : typeof raw === "boolean"
                          ? raw
                            ? "Yes"
                            : "No"
                          : personFieldValue(viewRow, f.key) || "-";
                        return (
                          <div key={f.key}>
                            <span className="font-semibold text-slate-500">
                              {f.label}:{" "}
                            </span>
                            <span className="text-slate-900">{display}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Change History Modal */}
      {historyRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Change History — Record #{String(historyRow.id)}
              </h3>
              <button
                onClick={() => setHistoryRow(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              {historyLoading ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Loading audit trail...
                </div>
              ) : (historyData?.rows || []).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No change history recorded for this item yet.
                </div>
              ) : (
                (historyData?.rows || []).map((log) => (
                  <div
                    key={log.id}
                    className="border border-slate-200 rounded-xl p-3 text-xs space-y-1.5"
                  >
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-900 uppercase">
                        {log.action} · {log.userName}
                      </span>
                      <span className="text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-slate-700">{log.summary}</div>
                    {log.changes && Object.keys(log.changes).length > 0 && (
                      <div className="bg-slate-50 rounded-lg p-2 space-y-1">
                        {Object.entries(log.changes).map(([col, diff]) => (
                          <div key={col} className="text-[11px]">
                            <span className="font-semibold text-slate-700">{col}: </span>
                            <span className="text-rose-700 line-through mr-1">
                              {String(diff.old ?? "null")}
                            </span>
                            →{" "}
                            <span className="text-emerald-800 font-medium">
                              {String(diff.new ?? "null")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {config.importSample && (
        <ImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          title={config.title}
          table={config.tableKey}
          templateColumns={exportCols}
          sampleRow={config.importSample}
          onUpload={async (importRows) => {
            const res = await fetch(config.apiUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ importRows }),
            });
            const json = await readJson(res);
            if (!res.ok) throw new Error(json.error || "Import failed");
            toast(`Imported ${json.count || importRows.length} record(s)`);
            queryClient.invalidateQueries({ queryKey: ["list", config.apiUrl] });
            queryClient.invalidateQueries({ queryKey: [config.apiUrl] });
          }}
        />
      )}
    </ErpShell>
  );
}
