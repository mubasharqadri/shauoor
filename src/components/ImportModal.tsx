"use client";

import React, { useState } from "react";
import { X, Upload, Download, CheckCircle2 } from "lucide-react";
import { downloadImportCSV,downloadImportExcel, type ExportColumn } from "@/lib/exports";
import {
  describeDelimiter,
  readSpreadsheetPreview,
  type SpreadsheetRead,
} from "@/lib/spreadsheet";
import { buildTemplateColumns, useTableColumns } from "@/hooks/use-table-columns";

/** Upload options handed to the page: the parent flag plus any extra switch. */
export interface ImportOptions {
  createMissingParents: boolean;
  firstDataRow: number;
  [flag: string]: boolean | number;
}

export default function ImportModal({
  open,
  onClose,
  title,
  table,
  templateColumns,
  sampleRow,
  hint,
  supportsParentCreation,
  extraOption,
  onUpload,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /**
   * Table registry key (e.g. `donors`). When provided, the template, preview and
   * header matching use **every column** of that table instead of a subset.
   */
  table?: string;
  /** Fallback columns for imports that are not a straight table insert. */
  templateColumns?: ExportColumn[];
  sampleRow?: Record<string, unknown>;
  /** Short instruction shown under the title (format rules, parent names…). */
  hint?: string;
  /** Geography imports can create parents (province / district) missing from the file. */
  supportsParentCreation?: boolean;
  /**
   * One document-level switch that changes what the import does (e.g. “post the
   * payment voucher and mark the batch paid”). Its value reaches `onUpload` as
   * `options[extraOption.key]`.
   */
  extraOption?: {
    key: string;
    label: string;
    description?: string;
    defaultChecked?: boolean;
  };
  onUpload: (
    rows: Record<string, unknown>[],
    options: ImportOptions
  ) => Promise<void>;
}) {
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [preview, setPreview] = useState<SpreadsheetRead | null>(null);
  const [createMissingParents, setCreateMissingParents] = useState(true);
  const [extraChecked, setExtraChecked] = useState(extraOption?.defaultChecked ?? true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const schema = useTableColumns(table);

  if (!open) return null;

  // Every column of the table when a registry key is given, otherwise the
  // explicitly supplied columns (grouped document imports such as vouchers).
  const templateSource: ExportColumn[] =
    table && schema.columns.length > 0
      ? buildTemplateColumns(schema.columns)
      : templateColumns ?? [];

  const templateSample: Record<string, unknown> =
    table && schema.columns.length > 0
      ? { ...schema.sampleRow, ...(sampleRow ?? {}) }
      : sampleRow ?? {};

  const columnCount = templateSource.length;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (templateSource.length === 0) {
        setError("The column list is still loading, please try again in a moment.");
        return;
      }
      const read = await readSpreadsheetPreview(file, templateSource);

      if (read.headers.length === 0) {
        setError("The file has no header row. The first row must contain column headers.");
        setParsedRows([]);
        setPreview(null);
        return;
      }

      if (read.mapping.every((entry) => !entry.key)) {
        setError(
          `The header row was not recognised. Expected ${templateSource
            .slice(0, 4)
            .map((column) => `“${column.label}”`)
            .join(", ")}. The file contains: ${read.headers.filter(Boolean).join(", ")}. ` +
            "Download the CSV template and keep its first row unchanged."
        );
        setParsedRows([]);
        setPreview(null);
        return;
      }

      if (read.rows.length === 0) {
        setError("No actual data rows found. Rows marked EXAMPLE are intentionally skipped.");
        setParsedRows([]);
        setPreview(null);
        return;
      }

      const needsName = templateSource.some((column) => column.key === "name");
      if (needsName && !read.mapping.some((entry) => entry.key === "name")) {
        const nameColumn = templateSource.find((column) => column.key === "name");
        setError(
          `The “${nameColumn?.label ?? "Name"}” column was not found in the file. ` +
            `Found columns: ${read.headers.filter(Boolean).join(", ") || "none"}.`
        );
        setParsedRows([]);
        setPreview(null);
        return;
      }

      setParsedRows(read.rows);
      setPreview(read);
    } catch (err) {
      setParsedRows([]);
      setPreview(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not parse the file. Please use the template format."
      );
    } finally {
      // Allow re-selecting the same file (e.g. after fixing it in Excel).
      e.target.value = "";
    }
  };

  const handleSubmit = async () => {
    if (parsedRows.length === 0) return;
    setLoading(true);
    setError("");
    try {
      await onUpload(parsedRows, {
        createMissingParents,
        firstDataRow: preview?.firstDataRow ?? 2,
        ...(extraOption ? { [extraOption.key]: extraChecked } : {}),
      });
      setParsedRows([]);
      setPreview(null);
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
            <p className="text-xs text-slate-500">
              {hint || "Download CSV template, populate rows, preview & upload"}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {table && schema.error ? (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Could not load the full column list ({schema.error}). The template below
              uses the page&apos;s fields only.
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-600">
              Step 1: Download the standardized CSV template —{" "}
              <span className="font-semibold text-slate-800">
                all {columnCount} columns
              </span>{" "}
              of {title}.
              {schema.isLoading && table ? " Loading column list…" : ""}
            </div>
            <button
              type="button"
              disabled={templateSource.length === 0}
              onClick={() =>
                downloadImportCSV(
                  `${title.toLowerCase().replace(/\s+/g, "-")}-template`,
                  templateSource,
                  [templateSample]
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" /> CSV Template
              {templateSource.length > 0 ? ` (${templateSource.length})` : ""}
            </button>
            <button type="button" disabled={!templateSource.length} onClick={()=>void downloadImportExcel(title.toLowerCase().replace(/\s+/g,"-")+"-template",templateSource,[templateSample])} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold"><Download className="w-3.5 h-3.5"/> Excel Template</button>
          </div>
          <p className="text-xs text-slate-500">Sample rows marked EXAMPLE are not imported. Leave this column blank for actual data.</p>

          <label className="block border-2 border-dashed border-emerald-300 rounded-xl p-6 text-center cursor-pointer hover:bg-emerald-50/40 transition">
            <Upload className="w-6 h-6 text-emerald-700 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-800">
              Click to select CSV or Excel (.xlsx) file
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              First row must contain column headers · comma, tab or semicolon separated
            </div>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.xlsx"
              onChange={handleFile}
              className="hidden"
            />
          </label>

          {error && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {supportsParentCreation && parsedRows.length > 0 && (
            <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createMissingParents}
                onChange={(event) => setCreateMissingParents(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold">Create missing parents automatically.</span>{" "}
                If a province / district named in the file does not exist yet, it is created
                first (with the spelling from the file) so the rows import cleanly.
              </span>
            </label>
          )}

          {extraOption && parsedRows.length > 0 && (
            <label className="flex items-start gap-2 text-xs text-slate-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={extraChecked}
                onChange={(event) => setExtraChecked(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold">{extraOption.label}</span>
                {extraOption.description ? ` ${extraOption.description}` : ""}
              </span>
            </label>
          )}

          {preview && parsedRows.length > 0 && (
            <div className="text-[11px] space-y-1.5 border border-slate-200 rounded-lg px-3 py-2 bg-white">
              <div className="text-slate-600">
                Detected <span className="font-semibold">{describeDelimiter(preview.delimiter)}</span>{" "}
                · header on row {preview.headerRow} · {preview.rows.length} data row(s) ·{" "}
                {preview.mapping.filter((entry) => entry.key).length}/{preview.headers.length}{" "}
                columns recognised
              </div>
              <div className="flex flex-wrap gap-1">
                {preview.mapping
                  .filter((entry) => entry.key)
                  .map((entry) => (
                    <span
                      key={`${entry.header}-${entry.key}`}
                      className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-mono"
                    >
                      {entry.header} → {entry.key}
                    </span>
                  ))}
              </div>
              {preview.unmatched.length > 0 && (
                <div className="text-amber-800">
                  Ignored column(s) with no matching field: {preview.unmatched.join(", ")}
                </div>
              )}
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
                      {templateSource.map((c) => (
                        <th key={c.key} className="px-2.5 py-2 text-left font-semibold">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 10).map((r, i) => (
                      <tr key={i}>
                        {templateSource.map((c) => (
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
