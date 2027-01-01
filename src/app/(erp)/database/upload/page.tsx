"use client";

import React, { useMemo, useState } from "react";
import ErpShell from "@/components/ErpShell";
import ImportModal from "@/components/ImportModal";
import { useToast } from "@/components/Providers";
import {
  readSpreadsheetObjects,
  readSpreadsheetPreview,
  validateSpreadsheetRead,
} from "@/lib/spreadsheet";
import { downloadImportCSV, type ExportColumn } from "@/lib/exports";
import {
  Download,
  Loader2,
  Upload,
  CheckCircle2,
  FileSpreadsheet,
  MapPin,
  BookOpen,
} from "lucide-react";
import { readJson } from "@/lib/http";
import { buildTemplateColumns, useTableColumns } from "@/hooks/use-table-columns";
import {
  GEO_TEMPLATES,
  VOUCHER_IMPORT_COLUMNS,
  VOUCHER_IMPORT_SAMPLE,
  VOUCHER_IMPORT_SAMPLE_CREDIT,
  isGeoTarget,
} from "@/lib/geo-templates";

/**
 * Every bulk import in one place:
 *  · table targets (template = every column of the table),
 *  · the five geography targets (parent by **name**, e.g. “Lahore, Punjab”),
 *  · line-based accounting vouchers (rows sharing a voucher no. form one voucher).
 */

const TABLE_TARGETS = [
  { key: "donors", label: "Donors" },
  { key: "donees", label: "Donees" },
  { key: "employees", label: "Employees" },
  { key: "accounts", label: "Chart of Accounts" },
  { key: "costCenters", label: "Cost Centers" },
  { key: "campaigns", label: "Campaigns" },
  { key: "leads", label: "CRM Leads" },
];

const GEO_TARGET_KEYS = ["countries", "provinces", "districts", "cities", "areas"] as const;

export default function DatabaseBulkUploadPage() {
  const { toast } = useToast();
  const [targetKey, setTargetKey] = useState(TABLE_TARGETS[0].key);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [uploading, setUploading] = useState(false);
  const [lastReport, setLastReport] = useState<{
    label: string;
    count: number;
    skipped: number;
    failed: Array<{ row: number; reason: string }>;
  } | null>(null);
  const [voucherOpen, setVoucherOpen] = useState(false);

  const target = TABLE_TARGETS.find((t) => t.key === targetKey) ?? TABLE_TARGETS[0];

  // Table targets: template straight from the schema registry.
  const { columns: schemaColumns, sampleRow, isLoading: schemaLoading } =
    useTableColumns(targetKey);
  const columns: ExportColumn[] = useMemo(
    () => buildTemplateColumns(schemaColumns),
    [schemaColumns]
  );

  const handleFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    templateColumns: ExportColumn[]
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (templateColumns.length === 0) {
        toast("Column list is still loading, please try again in a moment.", "error");
        return;
      }
      const mapped = await readSpreadsheetObjects(file, templateColumns);
      if (mapped.length === 0) {
        toast("No data rows found. The first row must contain column headers.", "error");
        setRows([]);
        return;
      }
      setRows(mapped);
    } catch (err) {
      setRows([]);
      toast(err instanceof Error ? err.message : "Could not read the selected file.", "error");
    } finally {
      e.target.value = "";
    }
  };

  const handleUpload = async () => {
    if (rows.length === 0) return;
    setUploading(true);
    try {
      const res = await fetch("/api/database/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: targetKey, rows }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Import failed");
      toast(
        `Uploaded ${json.count} records into ${target.label}!` +
          (json.skipped ? ` · ${json.skipped} skipped` : "")
      );
      setLastReport({
        label: target.label,
        count: Number(json.count ?? 0),
        skipped: Number(json.skipped ?? 0),
        failed: Array.isArray(json.failed) ? json.failed : [],
      });
      setRows([]);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setUploading(false);
    }
  };

  const geoFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    geoKey: (typeof GEO_TARGET_KEYS)[number]
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const template = GEO_TEMPLATES[geoKey];
    try {
      const read = await readSpreadsheetPreview(file, template.columns);
      validateSpreadsheetRead(read, template.columns);
      setUploading(true);
      const res = await fetch("/api/database/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: geoKey,
          rows: read.rows,
          firstDataRow: read.firstDataRow,
          createMissingParents: true,
        }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Import failed");

      const imported = Number(json.count ?? 0);
      const failures: Array<{ row: number; reason: string }> = Array.isArray(json.failed)
        ? json.failed
        : [];
      const duplicates: Array<{ row: number; reason: string }> = Array.isArray(json.duplicates)
        ? json.duplicates
        : [];
      const createdParents: string[] = Array.isArray(json.createdParents)
        ? json.createdParents
        : [];

      toast(
        imported === 0 && failures.length > 0
          ? `Nothing imported — ${failures[0].reason}`
          : `Uploaded ${imported} ${template.label.toLowerCase()}` +
              (duplicates.length ? ` · ${duplicates.length} already existed` : "") +
              (failures.length ? ` · ${failures.length} failed` : "") +
              (createdParents.length ? ` · created ${createdParents.length} parent(s)` : ""),
        imported === 0 && failures.length > 0 ? "error" : undefined
      );
      setLastReport({
        label: template.label,
        count: imported,
        skipped: Number(json.skipped ?? 0),
        failed: [...failures, ...duplicates],
      });
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <ErpShell
      title="Bulk Database Upload"
      subtitle="Everything in one place: master-data tables, the five geography levels and accounting vouchers — each with its CSV template"
    >
      <div className="space-y-6">
        {lastReport && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> {lastReport.label}: {lastReport.count} inserted,{" "}
              {lastReport.skipped} skipped
              {lastReport.failed.length > 0 ? ` — first issue: ${lastReport.failed[0].reason}` : ""}
            </span>
            <button onClick={() => setLastReport(null)} className="underline font-semibold">
              Dismiss
            </button>
          </div>
        )}

        {/* -------------------------- master data -------------------------- */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-800" />
            <h2 className="text-sm font-bold text-slate-900">Master data tables</h2>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {TABLE_TARGETS.map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  setTargetKey(t.key);
                  setRows([]);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  targetKey === t.key
                    ? "bg-emerald-800 text-white border-emerald-800"
                    : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div>
              <h3 className="font-bold text-slate-900">Import target: {target.label}</h3>
              <p className="text-xs text-slate-500">
                {columns.length
                  ? `Template and preview contain all ${columns.length} columns of ${target.label}.`
                  : "Download the CSV template, populate rows, preview & commit to PostgreSQL."}
              </p>
            </div>
            <button
              onClick={() =>
                downloadImportCSV(`${target.key}-template`, columns, columns.length ? [sampleRow] : [])
              }
              disabled={columns.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold hover:bg-slate-100 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {schemaLoading ? "Loading columns…" : `Download CSV template (${columns.length} columns)`}
            </button>
          </div>

          <label className="block border-2 border-dashed border-emerald-300 rounded-2xl p-6 text-center cursor-pointer hover:bg-emerald-50/40">
            {schemaLoading ? (
              <Loader2 className="w-7 h-7 text-emerald-700 mx-auto mb-2 animate-spin" />
            ) : (
              <Upload className="w-7 h-7 text-emerald-700 mx-auto mb-2" />
            )}
            <div className="text-sm font-bold text-slate-800">
              Select CSV or Excel (.xlsx) file for {target.label}
            </div>
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => handleFile(e, columns)}
              className="hidden"
            />
          </label>

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" /> Ready to upload {rows.length} row(s)
                </span>
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-60"
                >
                  {uploading ? "Uploading..." : `Commit ${rows.length} row(s)`}
                </button>
              </div>
              <div className="overflow-x-auto border rounded-xl max-h-64">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      {columns.map((c) => (
                        <th key={c.key} className="px-3 py-2 whitespace-nowrap">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.slice(0, 15).map((r, i) => (
                      <tr key={i}>
                        {columns.map((c) => (
                          <td key={c.key} className="px-3 py-1.5 whitespace-nowrap">
                            {String(r[c.key] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* --------------------------- geography --------------------------- */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-800" />
            <h2 className="text-sm font-bold text-slate-900">
              Locations — Countries → Provinces → Districts → Cities → Areas
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Each template takes the parent as a <span className="font-semibold">name</span> (e.g.
            “Lahore, Punjab”); existing rows are skipped, so a file can be re-uploaded safely.
            Upload level by level — countries first, then provinces, and so on.
          </p>

          <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">
            {GEO_TARGET_KEYS.map((key) => {
              const template = GEO_TEMPLATES[key];
              return (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 p-3 space-y-2 flex flex-col"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">{template.label}</h3>
                    <span className="text-[10px] text-slate-500">
                      {template.columns.length} col.
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-snug flex-1">{template.hint}</p>
                  <button
                    onClick={() =>
                      downloadImportCSV(`${key}-template`, template.columns, [template.sampleRow])
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-bold hover:bg-slate-100"
                  >
                    <Download className="w-3 h-3" /> Template
                  </button>
                  <label className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-800 px-2 py-1 text-[11px] font-bold text-white cursor-pointer hover:bg-emerald-900">
                    <Upload className="w-3 h-3" /> Upload CSV
                    <input
                      type="file"
                      accept=".csv,.xlsx"
                      onChange={(e) => geoFile(e, key)}
                      className="hidden"
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </div>

        {/* ---------------------------- vouchers --------------------------- */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-800" />
            <h2 className="text-sm font-bold text-slate-900">Accounting vouchers</h2>
          </div>
          <p className="text-xs text-slate-500">
            One row per voucher <span className="font-semibold">line</span>; rows sharing a voucher
            number become one voucher. Leave the number empty to let the system allocate the next
            one for that type. Every voucher is validated for balance before it is posted.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                downloadImportCSV("vouchers-template", VOUCHER_IMPORT_COLUMNS, [
                  VOUCHER_IMPORT_SAMPLE,
                  VOUCHER_IMPORT_SAMPLE_CREDIT,
                ])
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold hover:bg-slate-100"
            >
              <Download className="w-4 h-4" /> Download voucher CSV template
            </button>
            <button
              onClick={() => setVoucherOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
            >
              <Upload className="w-4 h-4" /> Upload voucher CSV
            </button>
          </div>
        </div>
      </div>

      <ImportModal
        open={voucherOpen}
        onClose={() => setVoucherOpen(false)}
        title="Accounting vouchers"
        hint="One row per line. Rows sharing a voucher no. are grouped into a single balanced voucher; leave it blank for auto-numbering."
        templateColumns={VOUCHER_IMPORT_COLUMNS}
        sampleRow={VOUCHER_IMPORT_SAMPLE}
        onUpload={async (importRows) => {
          const res = await fetch("/api/accounting/vouchers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ importRows }),
          });
          const json = await readJson(res);
          if (!res.ok) throw new Error(json.error || "Voucher import failed");
          toast(`Imported ${json.rows?.length ?? 1} balanced voucher(s)`);
        }}
      />
    </ErpShell>
  );
}
