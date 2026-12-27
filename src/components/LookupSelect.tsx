"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2, Search, X } from "lucide-react";
import { useDebouncedValue } from "@/hooks/use-list-query";
import { readJson } from "@/lib/http";

export interface LookupOption {
  id: number;
  label: string;
  sub?: string;
}

/**
 * Searchable dropdown backed by `/api/options`.
 *
 * Only the rows the user is searching for are fetched (30 by default), so a
 * picker over 100k donors performs exactly like one over 10.
 */
export default function LookupSelect({
  entity,
  value,
  onChange,
  onSelect,
  placeholder = "Search...",
  emptyLabel = "None",
  allowClear = true,
  disabled = false,
  required = false,
  className = "",
  initialLabel = "",
  params,
}: {
  /** Entity key accepted by `/api/options` (donors, donees, employees, ...). */
  entity: string;
  value: string | number | null | undefined;
  onChange: (value: string) => void;
  onSelect?: (option: LookupOption | null) => void;
  placeholder?: string;
  emptyLabel?: string;
  allowClear?: boolean;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /** Label for a value that is already selected (e.g. when editing). */
  initialLabel?: string;
  /** Extra query parameters, e.g. `{ parentId: countryId }` for geography. */
  params?: Record<string, string | number | null | undefined>;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const search = useDebouncedValue(term, 250);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const currentValue = value === null || value === undefined ? "" : String(value);
  const paramsKey = Object.entries(params ?? {})
    .filter(([, raw]) => raw !== null && raw !== undefined && String(raw) !== "")
    .map(([key, raw]) => `${key}=${raw}`)
    .sort()
    .join("&");

  // Label of the option the user picked in this session, tagged with its id so a
  // value changed from the outside can never show a stale label.
  const [picked, setPicked] = useState<{ id: string; label: string } | null>(
    initialLabel && currentValue ? { id: currentValue, label: initialLabel } : null
  );

  // Resolve a label for a value that arrived pre-set (edit forms, URL state).
  const { data: resolved } = useQuery<LookupOption | null>({
    queryKey: ["lookup-one", entity, currentValue, paramsKey],
    enabled: Boolean(currentValue) && picked?.id !== currentValue,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      try {
        const res = await fetch(
          `/api/options?entity=${encodeURIComponent(entity)}&id=${encodeURIComponent(
            currentValue
          )}${paramsKey ? `&${paramsKey}` : ""}`
        );
        if (!res.ok) return null;
        const json = await readJson<{ rows?: LookupOption[] }>(res);
        return json.rows?.[0] ?? null;
      } catch {
        return null;
      }
    },
  });

  const label = picked?.id === currentValue ? picked.label : resolved?.label ?? "";

  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const { data, isFetching } = useQuery<{ rows: LookupOption[]; hasMore?: boolean }>({
    queryKey: ["lookup", entity, search, paramsKey],
    enabled: open,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const res = await fetch(
        `/api/options?entity=${encodeURIComponent(entity)}&q=${encodeURIComponent(
          search
        )}${paramsKey ? `&${paramsKey}` : ""}`
      );
      const json = await readJson<{ rows: LookupOption[]; hasMore?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(json.error || "Failed to load options");
      return json;
    },
  });

  const options = useMemo(() => data?.rows ?? [], [data?.rows]);

  const pick = (option: LookupOption | null) => {
    onChange(option ? String(option.id) : "");
    onSelect?.(option);
    setPicked(option ? { id: String(option.id), label: option.label } : null);
    setOpen(false);
    setTerm("");
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((previous) => !previous)}
        className="lookup-trigger w-full min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm flex items-center justify-between gap-2 focus:border-emerald-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={currentValue ? "truncate" : "truncate text-slate-400"}>
          {currentValue ? label || `#${currentValue}` : placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {currentValue && allowClear && !disabled && (
            <X
              className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600"
              onClick={(event) => {
                event.stopPropagation();
                pick(null);
              }}
            />
          )}
          <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400" />
        </span>
      </button>

      {/* Keeps native required-form validation working. */}
      {required && (
        <input
          tabIndex={-1}
          value={currentValue}
          required
          onChange={() => {}}
          className="absolute inset-0 opacity-0 pointer-events-none"
        />
      )}

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="relative border-b border-slate-100 p-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Type to search..."
              className="w-full h-8 rounded-lg border border-slate-200 pl-8 pr-2 text-xs focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {allowClear && (
              <button
                type="button"
                onClick={() => pick(null)}
                className="w-full text-left px-3 py-2 text-xs text-slate-500 hover:bg-slate-50"
              >
                {emptyLabel}
              </button>
            )}

            {isFetching && options.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching...
              </div>
            ) : options.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500">No matches found.</div>
            ) : (
              options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => pick(option)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-emerald-50/70 flex items-start justify-between gap-2"
                >
                  <span>
                    <span className="font-semibold text-slate-800">{option.label}</span>
                    {option.sub && (
                      <span className="block text-[11px] text-slate-500">{option.sub}</span>
                    )}
                  </span>
                  {String(option.id) === currentValue && (
                    <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  )}
                </button>
              ))
            )}

            {data?.hasMore && (
              <div className="px-3 py-2 text-[11px] text-slate-500 border-t border-slate-100">
                Showing the first matches — refine your search for more.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
