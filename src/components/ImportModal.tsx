"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import { X, Upload, Download, CheckCircle2 } from "lucide-react";
import { downloadCSV, type ExportColumn } from "@/lib/exports";

export default function ImportModal({
  open,
  onClose,
  title,
  templateColumns,
  sampleRow,
  onUpload,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  templateColumns: ExportColumn[];
  sampleRow: Record<string, unknown>;
  onUpload: (rows: Record<string, unknown>[]) => Promise<void>;
}) {
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      // Map labels back to keys if user kept template header labels
      const labelToKey = new Map<string, string>();
      for (const col of templateColumns) {
        labelToKey.set(col.label.toLowerCase(), col.key);
        labelToKey.set(col.key.toLowerCase(), col.key);
      }

      const mapped = rawJson.map((row) => {
        const obj: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(row)) {
          const targetKey = labelToKey.get(k.trim().toLowerCase()) || k;
          obj[targetKey] = v;
        }
        return obj;
      });
      setParsedRows(mapped);
    } catch {
      setError("Could not parse CSV/Excel file. Please use the template format.");
    }
  };

  const handleSubmit = async () => {
    if (parsedRows.length === 0) return;
    setLoading(true);
    setError("");
    try {
      await onUpload(parsedRows);
      setParsedRows([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[88vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Import {title}</h3>
            <p className="text-xs text-slate-500">Download CSV template, populate rows, preview & upload</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-600">
              Step 1: Download the standardized CSV template with required columns.
            </div>
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  `${title.toLowerCase().replace(/\s+/g, "-")}-template`,
                  templateColumns,
                  [sampleRow]
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Download className="w-3.5 h-3.5" /> CSV Template
            </button>
          </div>

          <label className="block border-2 border-dashed border-emerald-300 rounded-xl p-6 text-center cursor-pointer hover:bg-emerald-50/40 transition">
            <Upload className="w-6 h-6 text-emerald-700 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-800">
              Click to select CSV or Excel (.xlsx) file
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              First row must contain column headers
            </div>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFile}
              className="hidden"
            />
          </label>

          {error && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4" />
                Preview ({parsedRows.length} rows ready to import)
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-52">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      {templateColumns.slice(0, 5).map((c) => (
                        <th key={c.key} className="px-2.5 py-2 text-left font-semibold">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 10).map((r, i) => (
                      <tr key={i}>
                        {templateColumns.slice(0, 5).map((c) => (
                          <td key={c.key} className="px-2.5 py-1.5 text-slate-700">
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

        <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsedRows.length === 0 || loading}
            onClick={handleSubmit}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-800 text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            {loading ? "Importing..." : `Upload ${parsedRows.length} Row(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}
