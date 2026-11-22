"use client";

import React, { useState } from "react";
import { Plus, Check, X } from "lucide-react";

export interface AreaItem {
  id: number;
  cityId: number;
  name: string;
}

export default function AreaSelect({
  cityId,
  areas,
  value,
  onChange,
  onAreaCreated,
}: {
  cityId: number | string | null | undefined;
  areas: AreaItem[];
  value: number | string | null | undefined;
  onChange: (val: string) => void;
  onAreaCreated: (area: AreaItem) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = cityId
    ? areas.filter((a) => String(a.cityId) === String(cityId))
    : areas;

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
    try {
      const res = await fetch("/api/setup/areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), cityId: Number(cityId) }),
      });
      const json = await res.json();
      if (res.ok && json.row) {
        onAreaCreated(json.row);
        onChange(String(json.row.id));
        setNewName("");
        setAdding(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <select
          value={value ? String(value) : ""}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-700 focus:outline-none"
        >
          <option value="">Select Area...</option>
          {filtered.map((a) => (
            <option key={a.id} value={String(a.id)}>
              {a.name}
            </option>
          ))}
        </select>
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
            className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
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
      )}
    </div>
  );
}
