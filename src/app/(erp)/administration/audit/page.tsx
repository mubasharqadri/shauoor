"use client";

import React, { useState } from "react";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import { useListQuery, useDebouncedValue } from "@/hooks/use-list-query";
import { ChevronDown, ChevronRight } from "lucide-react";

interface AuditLogRow {
  id: number;
  createdAt: string;
  userName: string;
  module: string;
  action: string;
  recordId: string;
  summary: string;
  changes: Record<string, { old: unknown; new: unknown }>;
}

export default function AuditLogPage() {
  const [filterInputs, setFilterInputs] = useState({
    module: "",
    action: "",
    user: "",
    recordId: "",
    from: "",
    to: "",
  });
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  // Debounce the free-text filters so each keystroke does not hit the server.
  const settledFilters = useDebouncedValue(
    JSON.stringify({
      module: filterInputs.module,
      action: filterInputs.action,
      user: filterInputs.user,
      recordId: filterInputs.recordId,
    }),
    300
  );
  const { module, action, user, recordId } = JSON.parse(settledFilters) as {
    module: string;
    action: string;
    user: string;
    recordId: string;
  };

  const {
    rows,
    total,
    page,
    pageSize,
    totalPages,
    isLoading,
    isFetching,
    error,
    setPage,
    setPageSize,
    fetchAllRows,
    refresh,
  } = useListQuery<AuditLogRow>({
    url: "/api/admin/audit",
    pageSize: 50,
    filters: {
      module,
      action,
      user,
      recordId,
      from: filterInputs.from,
      to: filterInputs.to,
    },
  });

  /** Applies a filter change and jumps back to the first page. */
  const updateFilter = (patch: Partial<typeof filterInputs>) => {
    setFilterInputs((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };

  return (
    <ErpShell
      title="Audit & Compliance Log"
      subtitle="Column-level old → new diffs for every create, update, delete, cancel, import & login"
      actions={
        <ExportButtons
          title="Audit Compliance Log"
          filename="audit-log"
          table="auditLogs"
          columns={[
            { key: "createdAt", label: "Timestamp" },
            { key: "userName", label: "User" },
            { key: "module", label: "Module" },
            { key: "action", label: "Action" },
            { key: "recordId", label: "Record ID" },
            { key: "summary", label: "Summary" },
          ]}
          rows={rows}
          fetchRows={fetchAllRows}
        />
      }
    >
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
          <input placeholder="Module (e.g. donors)" value={filterInputs.module} onChange={(e) => updateFilter({ module: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
          <input placeholder="Action (create/update...)" value={filterInputs.action} onChange={(e) => updateFilter({ action: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
          <input placeholder="User Name" value={filterInputs.user} onChange={(e) => updateFilter({ user: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
          <input placeholder="Record ID" value={filterInputs.recordId} onChange={(e) => updateFilter({ recordId: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
          <input type="date" value={filterInputs.from} onChange={(e) => updateFilter({ from: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
          <input type="date" value={filterInputs.to} onChange={(e) => updateFilter({ to: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600">
              {error}
              <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
            </div>
          ) : isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading audit trail...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Record</th>
                    <th className="px-4 py-3">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((log) => {
                    const hasDiff = log.changes && Object.keys(log.changes).length > 0;
                    return (
                      <React.Fragment key={log.id}>
                        <tr
                          onClick={() =>
                            hasDiff && setExpanded((p) => ({ ...p, [log.id]: !p[log.id] }))
                          }
                          className={hasDiff ? "hover:bg-slate-50 cursor-pointer" : ""}
                        >
                          <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap flex items-center gap-1">
                            {hasDiff &&
                              (expanded[log.id] ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              ))}
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 font-semibold">{log.userName}</td>
                          <td className="px-4 py-2.5 font-mono text-emerald-800">{log.module}</td>
                          <td className="px-4 py-2.5 uppercase font-bold text-[10px]">{log.action}</td>
                          <td className="px-4 py-2.5 font-mono">{log.recordId || "-"}</td>
                          <td className="px-4 py-2.5 text-slate-700">{log.summary}</td>
                        </tr>
                        {expanded[log.id] && hasDiff && (
                          <tr>
                            <td colSpan={6} className="bg-slate-50 px-8 py-3">
                              <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                                {Object.entries(log.changes).map(([col, d]) => (
                                  <div key={col} className="bg-white p-2 rounded border">
                                    <span className="font-bold text-slate-800">{col}: </span>
                                    <span className="text-rose-700 line-through mr-1">
                                      {String(d.old ?? "null")}
                                    </span>
                                    →{" "}
                                    <span className="text-emerald-800 font-semibold">
                                      {String(d.new ?? "null")}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {total > 0 && (
            <Pagination
              total={total}
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              isLoading={isFetching}
              itemLabel="audit entries"
            />
          )}
        </div>
      </div>
    </ErpShell>
  );
}
