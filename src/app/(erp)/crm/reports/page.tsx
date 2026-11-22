"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import { formatPKR } from "@/lib/exports";

export default function CrmReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["crm-reports"],
    queryFn: async () => (await fetch("/api/crm/reports")).json(),
  });

  const pipeline = (data?.pipeline || []) as Array<{ stage: string; count: number }>;
  const campaigns = (data?.campaigns || []) as Array<{
    id: number;
    name: string;
    type: string;
    status: string;
    targetAmount: string;
    raisedAmount: string;
  }>;
  const summary = data?.summary || {};
  const maxStage = Math.max(1, ...pipeline.map((p) => p.count));

  return (
    <ErpShell
      title="CRM Reports"
      subtitle="Lead pipeline funnel, campaign performance & donor conversion rate"
      actions={
        <ExportButtons
          title="Campaign Performance Report"
          filename="crm-campaign-report"
          columns={[
            { key: "name", label: "Campaign" },
            { key: "type", label: "Channel" },
            { key: "status", label: "Status" },
            { key: "targetAmount", label: "Target (PKR)" },
            { key: "raisedAmount", label: "Raised (PKR)" },
          ]}
          rows={campaigns as unknown as Record<string, unknown>[]}
        />
      }
    >
      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading CRM analytics...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Total Leads</div>
              <div className="text-2xl font-extrabold mt-1">{summary.totalLeads}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Conversion Rate</div>
              <div className="text-2xl font-extrabold text-emerald-800 mt-1">
                {summary.conversionRate}%
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Total Campaign Target</div>
              <div className="text-xl font-extrabold mt-1">{formatPKR(summary.totalTarget)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Total Raised</div>
              <div className="text-xl font-extrabold text-emerald-800 mt-1">
                {formatPKR(summary.totalRaised)}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Lead Pipeline Stage Chart</h2>
            <div className="space-y-3">
              {pipeline.map((p) => (
                <div key={p.stage} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{p.stage}</span>
                    <span>{p.count} lead(s)</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 rounded-full"
                      style={{ width: `${Math.round((p.count / maxStage) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm">
              Campaign Target vs Raised Performance
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Campaign</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Target</th>
                    <th className="px-4 py-2.5 text-right">Raised</th>
                    <th className="px-4 py-2.5 text-right">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {campaigns.map((c) => {
                    const pct = Math.round(
                      (Number(c.raisedAmount) / Math.max(1, Number(c.targetAmount))) * 100
                    );
                    return (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 font-bold">{c.name}</td>
                        <td className="px-4 py-2.5">{c.type}</td>
                        <td className="px-4 py-2.5">{c.status}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatPKR(c.targetAmount)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-800 font-bold">
                          {formatPKR(c.raisedAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold">{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </ErpShell>
  );
}
