"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Pencil, Printer, X } from "lucide-react";

/**
 * Shared read-only record dialog used across the HRM modules.
 *
 * Gives every record the same professional viewer: field list, previous / next
 * navigation inside the current page, an edit shortcut and A4/A5 printing.
 */
export default function RecordViewDialog({
  open,
  title,
  subtitle,
  badge,
  fields,
  position,
  onClose,
  onEdit,
  onPrint,
  onPrev,
  onNext,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  fields: Array<{ label: string; value: string }>;
  position?: string;
  onClose: () => void;
  onEdit?: () => void;
  onPrint?: (paper: "A4" | "A5") => void;
  onPrev?: () => void;
  onNext?: () => void;
  children?: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col">
        <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {badge}
            <div className="inline-flex items-center rounded-lg border border-slate-200 overflow-hidden">
              <button
                onClick={onPrev}
                disabled={!onPrev}
                title="Previous record"
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-[10px] font-semibold text-slate-500">{position || "-"}</span>
              <button
                onClick={onNext}
                disabled={!onNext}
                title="Next record"
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            {onPrint && (
              <>
                <button
                  onClick={() => onPrint("A4")}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  <Printer className="w-3.5 h-3.5" /> A4
                </button>
                <button
                  onClick={() => onPrint("A5")}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  <Printer className="w-3.5 h-3.5" /> A5
                </button>
              </>
            )}
            {onEdit && (
              <button
                onClick={onEdit}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-900"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
            {fields.map((field) => (
              <div key={field.label} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                <dt className="text-slate-500 font-semibold">{field.label}</dt>
                <dd className="text-slate-800 text-right break-words">{field.value || "-"}</dd>
              </div>
            ))}
          </dl>
          {children}
        </div>
      </div>
    </div>
  );
}
