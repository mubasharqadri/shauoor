"use client";

import React from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Plus,
  Printer,
  X,
} from "lucide-react";
import { exportPDF, printA4, type ExportColumn } from "@/lib/exports";

export interface SavedField {
  label: string;
  value: string;
}

const FIELD_COLUMNS: ExportColumn[] = [
  { key: "label", label: "Field" },
  { key: "value", label: "Value" },
];

/**
 * Green bar shown **inside** an entry form once a record is saved.
 *
 * It keeps the user on the entry screen: they can start another entry
 * (`+ New`), print the record they just saved (direct printer or PDF), or walk
 * to the neighbouring records (`Previous` / `Next`) without going back to the
 * list first.
 */
export default function EntrySuccessActions({
  title,
  summary,
  fields,
  onNew,
  onClose,
  onPrint,
  onPdf,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  position,
  busy = false,
}: {
  /** Document title used by the default print/PDF actions. */
  title: string;
  /** e.g. "Voucher CRV-0001 posted". */
  summary: string;
  /** Label/value pairs of the saved record (default print/PDF source). */
  fields?: SavedField[];
  onNew: () => void;
  onClose?: () => void;
  onPrint?: () => void;
  onPdf?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  /** e.g. "2 of 25" — shown between the navigation buttons. */
  position?: string;
  busy?: boolean;
}) {
  const rows = React.useMemo(
    () =>
      (fields ?? []).map((field) => ({
        label: field.label,
        value: field.value,
      })),
    [fields]
  );

  const canPrint = Boolean(fields?.length) || Boolean(onPrint);
  const canPdf = Boolean(fields?.length) || Boolean(onPdf);

  const handlePrint = () => {
    if (onPrint) return onPrint();
    printA4(title, FIELD_COLUMNS, rows, "portrait");
  };

  const handlePdf = () => {
    if (onPdf) return onPdf();
    exportPDF(title, FIELD_COLUMNS, rows, "portrait");
  };

  const buttonBase =
    "inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed no-print";

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2.5 space-y-2 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4" /> {summary}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="p-1 rounded-lg text-emerald-900/70 hover:bg-emerald-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onNew}
          disabled={busy}
          className={`${buttonBase} bg-emerald-800 text-white hover:bg-emerald-900`}
        >
          <Plus className="w-3.5 h-3.5" /> New
        </button>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!canPrint || busy}
          className={`${buttonBase} bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100`}
          title="Send straight to the printer"
        >
          <Printer className="w-3.5 h-3.5" /> Print
        </button>
        <button
          type="button"
          onClick={handlePdf}
          disabled={!canPdf || busy}
          className={`${buttonBase} bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100`}
          title="Download / open as PDF"
        >
          <FileDown className="w-3.5 h-3.5" /> PDF
        </button>

        <span className="mx-1 h-5 w-px bg-emerald-200" aria-hidden />

        <button
          type="button"
          onClick={onPrev}
          disabled={!onPrev || !hasPrev || busy}
          className={`${buttonBase} bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100`}
          title="Previous record"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Previous
        </button>
        {position && (
          <span className="text-[11px] font-semibold text-emerald-800 tabular-nums">
            {position}
          </span>
        )}
        <button
          type="button"
          onClick={onNext}
          disabled={!onNext || !hasNext || busy}
          className={`${buttonBase} bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100`}
          title="Next record"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
