"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Download,
  Printer,
  Receipt,
  Loader2,
} from "lucide-react";
import {
  exportExcel,
  exportPDF,
  downloadCSV,
  printA4,
  printReport,
  printThermal,
  type ExportColumn,
  type PrintReportOptions,
} from "@/lib/exports";
import { useToast } from "./Providers";
import { buildExportColumns, useTableColumns } from "@/hooks/use-table-columns";

export default function ExportButtons({
  title,
  filename,
  table,
  columns = [],
  rows,
  fetchRows,
  thermalBuilder,
  printBuilder,
  pdfColumns,
  printColumns,
  appendSchemaColumns = true,
  showOrientationToggle = true,
}: {
  title: string;
  filename: string;
  /**
   * Table registry key (e.g. `donors`). Columns are read from the table schema so
   * exports always contain **every** column — the `columns` prop then only
   * controls the preferred order and labels of the ones shown first.
   */
  table?: string;
  /** Preferred columns/labels; missing table columns are appended automatically. */
  columns?: ExportColumn[];
  /** Rows already on screen (used as a fallback). */
  rows?: object[];
  /**
   * Loads the complete, filtered collection from the API. Pass this on
   * paginated pages so exports always contain every matching record rather
   * than only the page currently visible.
   */
  fetchRows?: () => Promise<object[]>;
  thermalBuilder?: () => {
    title: string;
    lines: Array<{ label: string; value: string }>;
    footer?: string;
  };
  /**
   * Custom print layout (branded header, meta block, totals, signatures…).
   * Falls back to the plain A4 table printer when omitted.
   */
  printBuilder?: (
    data: Record<string, unknown>[],
    columns: ExportColumn[],
    orientation: "portrait" | "landscape"
  ) => PrintReportOptions;
  /**
   * Curated column list for the **PDF** export. Falls back to the full column
   * set, so pass the page's important columns to keep PDFs short and readable
   * while Excel still exports everything.
   */
  pdfColumns?: ExportColumn[];
  /** Curated column list for the **Print A4** output (same idea as `pdfColumns`). */
  printColumns?: ExportColumn[];
  /**
   * When `false`, only the `columns` prop is exported — used by pages that show
   * a curated, document-ready list instead of every table column.
   */
  appendSchemaColumns?: boolean;
  showOrientationToggle?: boolean;
}) {
  const { toast } = useToast();
  const schema = useTableColumns(table);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    columns.length > 6 || schema.columns.length > 6 ? "landscape" : "portrait"
  );
  const [busy, setBusy] = useState(false);

  const resolveRows = async (): Promise<Record<string, unknown>[]> => {
    const data = fetchRows ? await fetchRows() : (rows ?? []);
    return data as Record<string, unknown>[];
  };

  /**
   * Effective export columns: the page's preferred columns first, then every
   * remaining table column, then any extra scalar fields present in the data.
   */
  const buildColumns = (data: Record<string, unknown>[]): ExportColumn[] =>
    appendSchemaColumns
      ? buildExportColumns(
          schema.columns,
          columns,
          data.length > 0 ? data : ((rows ?? []) as Record<string, unknown>[])
        )
      : columns;

  const run = async (label: string, action: (data: Record<string, unknown>[]) => void | Promise<void>) => {
    if (table && schema.isLoading) {
      toast("The full column list is still loading — please try again in a moment.", "error");
      return;
    }
    setBusy(true);
    try {
      const data = await resolveRows();
      if (data.length === 0) {
        toast(`Nothing to export — no ${title.toLowerCase()} records match.`, "error");
        return;
      }
      await action(data);
    } catch (err) {
      toast(err instanceof Error ? err.message : `${label} export failed`, "error");
    } finally {
      setBusy(false);
    }
  };

  const buttonClass =
    "inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 transition disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <div className="flex flex-wrap items-center gap-1.5 no-print">
      {showOrientationToggle && (
        <select
          value={orientation}
          onChange={(event) =>
            setOrientation(event.target.value as "portrait" | "landscape")
          }
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
          title="Print & PDF page orientation"
        >
          <option value="portrait">A4 Portrait</option>
          <option value="landscape">A4 Landscape</option>
        </select>
      )}

      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />}

      <button
        type="button"
        disabled={busy}
        onClick={() =>
          run("Excel", (data) => exportExcel(filename, buildColumns(data), data))
        }
        className={`${buttonClass} hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200`}
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          run("PDF", (data) =>
            exportPDF(title, pdfColumns ?? buildColumns(data), data, orientation)
          )
        }
        className={`${buttonClass} hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200`}
      >
        <FileText className="w-3.5 h-3.5 text-rose-600" /> PDF
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          run("CSV", (data) => downloadCSV(filename, buildColumns(data), data))
        }
        className={`${buttonClass} hover:bg-slate-100`}
      >
        <Download className="w-3.5 h-3.5 text-slate-600" /> CSV
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          run("Print", (data) => {
            const columnsForPrint = printColumns ?? pdfColumns ?? buildColumns(data);
            if (printBuilder) {
              printReport(printBuilder(data, columnsForPrint, orientation));
              return;
            }
            printA4(title, columnsForPrint, data, orientation);
          })
        }
        className={`${buttonClass} hover:bg-slate-100`}
      >
        <Printer className="w-3.5 h-3.5 text-slate-700" /> Print A4
      </button>
      {thermalBuilder && (
        <button
          type="button"
          onClick={() => {
            const thermal = thermalBuilder();
            printThermal(thermal.title, thermal.lines, thermal.footer);
          }}
          className={`${buttonClass} hover:bg-amber-50 hover:text-amber-900`}
        >
          <Receipt className="w-3.5 h-3.5 text-amber-700" /> 80mm
        </button>
      )}
    </div>
  );
}
