"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { PERMISSION_MODULES, PERMISSION_ACTIONS, hasPermission } from "@/lib/permissions";
import { Plus, Save, Trash2, X, ShieldCheck } from "lucide-react";

interface RoleRow {
  id: number;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

export default function RolesMatrixPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [selectedRole, setSelectedRole] = useState<RoleRow | null>(null);
  const [perms, setPerms] = useState<string[]>([]);
  const [wildcardInput, setWildcardInput] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [newRole, setNewRole] = useState({ name: "", description: "" });

  const { data, isLoading } = useQuery<{ rows: RoleRow[] }>({
    queryKey: ["roles-matrix"],
    queryFn: async () => (await fetch("/api/admin/roles")).json(),
  });

  const selectRole = (r: RoleRow) => {
    setSelectedRole(r);
    setPerms([...(r.permissions || [])]);
  };

  const togglePerm = (mod: string, act: string) => {
    const key = `${mod}.${act}`;
    setPerms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!selectedRole) return;
      const res = await fetch(`/api/admin/roles/${selectedRole.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: perms }),
      });
      if (!res.ok) throw new Error("Save failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["roles-matrix"] });
      toast("Role permissions saved & enforced across sidebar and APIs!");
    },
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newRole, permissions: ["dashboard.view"] }),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["roles-matrix"] });
      toast("Role created");
      setNewOpen(false);
      setNewRole({ name: "", description: "" });
    },
  });

  const rows = data?.rows || [];

  return (
    <ErpShell
      title="Roles & Rights Matrix"
      subtitle="Granular module.action permission matrix with wildcard support (*, module.*, *.print)"
      actions={
        <button
          onClick={() => setNewOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> New Role
        </button>
      }
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2.5">
          {isLoading ? (
            <div className="p-6 bg-white rounded-2xl border text-xs text-slate-500">Loading roles...</div>
          ) : (
            rows.map((r) => (
              <div
                key={r.id}
                onClick={() => selectRole(r)}
                className={`p-4 rounded-2xl border cursor-pointer transition ${
                  selectedRole?.id === r.id
                    ? "bg-emerald-950 text-white border-emerald-900 shadow-md"
                    : "bg-white border-slate-200 hover:border-emerald-300"
                }`}
              >
                <div className="flex justify-between items-center">
                  <div className="font-bold text-sm">{r.name}</div>
                  {!r.isSystem && (
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        await fetch(`/api/admin/roles/${r.id}`, { method: "DELETE" });
                        qc.invalidateQueries({ queryKey: ["roles-matrix"] });
                      }}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className={`text-xs mt-1 ${selectedRole?.id === r.id ? "text-emerald-200" : "text-slate-500"}`}>
                  {r.description}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(r.permissions || []).slice(0, 4).map((p) => (
                    <span
                      key={p}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                        selectedRole?.id === r.id ? "bg-emerald-800 text-emerald-100" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {p}
                    </span>
                  ))}
                  {(r.permissions || []).length > 4 && (
                    <span className="text-[10px] opacity-75">+{(r.permissions || []).length - 4} more</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-8">
          {!selectedRole ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
              Select a role on the left to inspect or edit its permission matrix.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    {selectedRole.name} — Permission Matrix
                  </h2>
                  <p className="text-xs text-slate-500">Changes enforce immediately across sidebar & API endpoints</p>
                </div>
                <button
                  onClick={() => saveMut.mutate()}
                  disabled={saveMut.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
                >
                  <Save className="w-3.5 h-3.5" /> Save Matrix
                </button>
              </div>

              {/* Wildcards Bar */}
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-700">Wildcards:</span>
                <button
                  type="button"
                  onClick={() =>
                    setPerms((p) => (p.includes("*") ? p.filter((x) => x !== "*") : ["*"]))
                  }
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] ${
                    perms.includes("*") ? "bg-emerald-800 text-white border-emerald-800" : "bg-white"
                  }`}
                >
                  * (All Access)
                </button>
                <div className="flex gap-1 ml-auto">
                  <input
                    value={wildcardInput}
                    onChange={(e) => setWildcardInput(e.target.value)}
                    placeholder="e.g. *.print or donors.*"
                    className="h-7 rounded border px-2 text-xs font-mono bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (wildcardInput.trim() && !perms.includes(wildcardInput.trim())) {
                        setPerms([...perms, wildcardInput.trim()]);
                        setWildcardInput("");
                      }
                    }}
                    className="px-2.5 h-7 rounded bg-slate-800 text-white text-[11px] font-semibold"
                  >
                    Add Pattern
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[60vh]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Module / Page</th>
                      {PERMISSION_ACTIONS.map((a) => (
                        <th key={a} className="px-2.5 py-2.5 text-center capitalize">{a}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {PERMISSION_MODULES.map((m) => (
                      <tr key={m.key} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{m.label}</div>
                          <div className="text-[10px] text-slate-400">{m.group} · {m.key}</div>
                        </td>
                        {PERMISSION_ACTIONS.map((act) => {
                          const active = hasPermission(perms, m.key, act);
                          return (
                            <td key={act} className="px-2.5 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={active}
                                disabled={perms.includes("*")}
                                onChange={() => togglePerm(m.key, act)}
                                className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {newOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Create New Role</h3>
              <button type="button" onClick={() => setNewOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Role Name *" value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
            <textarea placeholder="Description" value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold">
              Create Role
            </button>
          </form>
        </div>
      )}
    </ErpShell>
  );
}
