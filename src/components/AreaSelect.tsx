"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Check, X } from "lucide-react";
import LookupSelect from "./LookupSelect";
import { readJson } from "@/lib/http";

export interface AreaItem {
  id: number;
  cityId: number;
  name: string;
}

/**
 * Area picker for one city.
 *
 * Areas are searched server-side through `/api/options?entity=areas&parentId=…`
 * instead of shipping every area of every city to the browser. Creating an area
 * inline refreshes the cached option list, so the new row is immediately
 * selectable without keeping a client-side copy of the table.
 */
export default function AreaSelect({
  cityId,
  value,
  onChange,
  required = false,
}: {
  cityId: number | string | null | undefined;
  value: number | string | null | undefined;
  onChange: (val: string) => void;
  required?: boolean;
}) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!newName.trim() || !cityId) return;
    if (
      !window.confirm(
        `Add new area "${newName.trim()}" to the selected city?`
      )
    ) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/setup/areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), cityId: Number(cityId) }),
      });
      const json = await readJson(res);
      if (!res.ok) {
        setError(json.error || "Could not create the area.");
        return;
      }
      if (json.row) {
        await queryClient.invalidateQueries({ queryKey: ["lookup", "areas"] });
        await queryClient.invalidateQueries({ queryKey: ["lookup-one", "areas"] });
        onChange(String(json.row.id));
        setNewName("");
        setAdding(false);
      }
    } catch {
      setError("Could not create the area.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <LookupSelect
          entity="areas"
          value={value}
          onChange={onChange}
          params={cityId ? { parentId: String(cityId) } : undefined}
          placeholder={cityId ? "Search area..." : "Select a city first"}
          emptyLabel="No area"
          disabled={!cityId}
          required={required}
          className="flex-1"
        />
        {cityId && (
          <button
            type="button"
            onClick={() => setAdding(!adding)}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Create new area inline"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {adding && (
        <div className="space-y-1">
          <div className="flex gap-1.5 items-center bg-emerald-50/70 border border-emerald-200 p-2 rounded-lg">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New area name..."
              className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs bg-white"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleCreate}
              className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="p-1.5 rounded bg-white border border-slate-300 text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {error && <div className="text-[11px] text-rose-600">{error}</div>}
        </div>
      )}
    </div>
  );
}
