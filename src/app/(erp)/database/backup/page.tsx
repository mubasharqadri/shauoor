"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { Database, Download } from "lucide-react";

export default function DatabaseBackupPage() {
  const { data, isLoading } = useQuery<{
    tables: Array<{ table: string; rows: number }>;
    totalTables: number;
    totalRows: number;
    canDownload:boolean;
  }>({
    queryKey: ["db-backup-stats"],
    queryFn: async () => (await fetch("/api/database/backup")).json(),
  });

  return (
    <ErpShell
      title="Database Backup"
      subtitle="Data export and provider backup guidance"
      actions={
        data?.canDownload ? <a
          href="/api/database/backup?download=json"
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
        >
          <Download className="w-4 h-4" /> Export Business JSON
        </a> : undefined
      }
    >
      <div className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border p-5">
            <div className="text-xs text-slate-500">PostgreSQL Tables</div>
            <div className="text-2xl font-extrabold text-emerald-900 mt-1">
              {data?.totalTables ?? "—"}
            </div>
          </div>
          <div className="bg-white rounded-2xl border p-5">
            <div className="text-xs text-slate-500">Total Live Records</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {data?.totalRows || 0}
            </div>
          </div>
          <div className="bg-white rounded-2xl border p-5 flex items-center gap-3">
            <Database className="w-8 h-8 text-emerald-700" />
            <div className="text-xs text-slate-600">
              For a restorable backup use your PostgreSQL provider or pg_dump. JSON excludes credentials and sessions.
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Scanning PostgreSQL tables...</div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200">
              {(data?.tables || []).map((t) => (
                <div key={t.table} className="bg-white px-4 py-3 flex justify-between items-center text-xs">
                  <span className="font-mono font-semibold text-slate-800">{t.table}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 font-bold">
                    {t.rows} rows
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ErpShell>
  );
}
