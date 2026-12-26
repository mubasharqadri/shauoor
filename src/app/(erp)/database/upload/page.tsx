"use client";

import React, { useMemo, useState } from "react";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { readSpreadsheetObjects } from "@/lib/spreadsheet";
import { downloadCSV, type ExportColumn } from "@/lib/exports";
import { Download, Loader2, Upload, CheckCircle2 } from "lucide-react";
import { readJson } from "@/lib/http";
import { buildTemplateColumns, useTableColumns } from "@/hooks/use-table-columns";

const TARGETS = [
  { key: "donors", label: "Donors" },
  { key: "donees", label: "Donees" },
  { key: "employees", label: "Employees" },
  { key: "accounts", label: "Chart of Accounts" },
  { key: "costCenters", label: "Cost Centers" },
  { key: "countries", label: "Countries" },
  { key: "cities", label: "Cities" },
  { key: "campaigns", label: "Campaigns" },
  { key: "leads", label: "CRM Leads" },
];

export default function DatabaseBulkUploadPage() {
  const { toast } = useToast();
  const [targetKey, setTargetKey] = useState(TARGETS[0].key);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [uploading, setUploading] = useState(false);

  const target = TARGETS.find((t) => t.key === targetKey)!;
  // Every column of the table — the template, the header matching and the
  // preview all come from the schema registry, so nothing is silently dropped.
  const { columns: schemaColumns, sampleRow, isLoading: schemaLoading } =
    useTableColumns(targetKey);
  const columns: ExportColumn[] = useMemo(
    () => buildTemplateColumns(schemaColumns),
    [schemaColumns]
  );

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (columns.length === 0) {
        toast("Column list is still loading, please try again in a moment.", "error");
        return;
      }
      const mapped = await readSpreadsheetObjects(file, columns);
      if (mapped.length === 0) {
        toast("No data rows found. The first row must contain column headers.", "error");
        setRows([]);
        return;
      }
      setRows(mapped);
    } catch (err) {
      setRows([]);
      toast(
        err instanceof Error ? err.message : "Could not read the selected file.",
        "error"
      );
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
      toast(`Uploaded ${json.count} records into ${target.label}!`);
      setRows([]);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <ErpShell
      title="Bulk Database Upload"
      subtitle="9 import targets with CSV template download, client preview & validated batch upload"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {TARGETS.map((t) => (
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

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Import Target: {target.label}</h2>
              <p className="text-xs text-slate-500">
                {columns.length
                  ? `Template and preview contain all ${columns.length} columns of ${target.label}.`
                  : "Download CSV template, populate rows, preview & commit to PostgreSQL"}
              </p>
            </div>
            <button
              onClick={() =>
                downloadCSV(
                  `${target.key}-template`,
                  columns,
                  columns.length ? [sampleRow] : []
                )
              }
              disabled={columns.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold hover:bg-slate-100 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {schemaLoading
                ? "Loading columns…"
                : `Download CSV Template (${columns.length} columns)`}
            </button>
          </div>

          <label className="block border-2 border-dashed border-emerald-300 rounded-2xl p-8 text-center cursor-pointer hover:bg-emerald-50/40">
            {schemaLoading ? (
              <Loader2 className="w-7 h-7 text-emerald-700 mx-auto mb-2 animate-spin" />
            ) : (
              <Upload className="w-7 h-7 text-emerald-700 mx-auto mb-2" />
            )}
            <div className="text-sm font-bold text-slate-800">
              Select CSV or Excel (.xlsx) file for {target.label}
            </div>
            <input type="file" accept=".csv,.xlsx" onChange={handleFile} className="hidden" />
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
                  className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
                >
                  {uploading ? "Uploading..." : `Commit ${rows.length} Row(s)`}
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
      </div>
    </ErpShell>
  );
}
