"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Download,
  Printer,
  Receipt,
} from "lucide-react";
import {
  exportExcel,
  exportPDF,
  downloadCSV,
  printA4,
  printThermal,
  type ExportColumn,
} from "@/lib/exports";

export default function ExportButtons({
  title,
  filename,
  columns,
  rows,
  thermalBuilder,
  showOrientationToggle = true,
}: {
  title: string;
  filename: string;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
  thermalBuilder?: () => { title: string; lines: Array<{ label: string; value: string }>; footer?: string };
  showOrientationToggle?: boolean;
}) {
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    columns.length > 6 ? "landscape" : "portrait"
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 no-print">
      {showOrientationToggle && (
        <select
          value={orientation}
          onChange={(e) => setOrientation(e.target.value as "portrait" | "landscape")}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
          title="Print & PDF Page Orientation"
        >
          <option value="portrait">A4 Portrait</option>
          <option value="landscape">A4 Landscape</option>
        </select>
      )}
      <button
        type="button"
        onClick={() => exportExcel(filename, columns, rows)}
        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200 transition"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel
      </button>
      <button
        type="button"
        onClick={() => exportPDF(title, columns, rows, orientation)}
        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 transition"
      >
        <FileText className="w-3.5 h-3.5 text-rose-600" /> PDF
      </button>
      <button
        type="button"
        onClick={() => downloadCSV(filename, columns, rows)}
        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
      >
        <Download className="w-3.5 h-3.5 text-slate-600" /> CSV
      </button>
      <button
        type="button"
        onClick={() => printA4(title, columns, rows, orientation)}
        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
      >
        <Printer className="w-3.5 h-3.5 text-slate-700" /> Print A4
      </button>
      {thermalBuilder && (
        <button
          type="button"
          onClick={() => {
            const t = thermalBuilder();
            printThermal(t.title, t.lines, t.footer);
          }}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-amber-50 hover:text-amber-900 transition"
        >
          <Receipt className="w-3.5 h-3.5 text-amber-700" /> 80mm
        </button>
      )}
    </div>
  );
}
