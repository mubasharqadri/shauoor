"use client";

import React from "react";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import Pagination from "@/components/Pagination";
import { formatPKR } from "@/lib/exports";
import { useListQuery, type ListResponse } from "@/hooks/use-list-query";

interface CampaignRow {
  id: number;
  name: string;
  type: string;
  status: string;
  targetAmount: string;
  raisedAmount: string;
}

interface CrmReportResponse extends ListResponse<CampaignRow> {
  pipeline: Array<{ stage: string; count: number }>;
  summary: {
    totalLeads: number;
    converted: number;
    conversionRate: number;
    totalTarget: number;
    totalRaised: number;
  };
}

export default function CrmReportsPage() {
  const {
    rows: campaigns,
    total,
    page,
    pageSize,
    totalPages,
    isLoading,
    isFetching,
    error,
    searchInput,
    setSearch,
    setPage,
    setPageSize,
    fetchAllRows,
    refresh,
    response,
  } = useListQuery<CampaignRow, CrmReportResponse>({
    url: "/api/crm/reports",
    pageSize: 25,
  });

  const pipeline = response?.pipeline ?? [];
  const summary = response?.summary;
  const maxStage = Math.max(1, ...pipeline.map((entry) => entry.count));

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
          rows={campaigns}
          fetchRows={fetchAllRows}
        />
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center text-sm text-rose-600">
            {error}
            <button onClick={refresh} className="ml-2 underline font-semibold">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Total Leads</div>
            <div className="text-2xl font-extrabold mt-1">
              {isLoading ? "—" : (summary?.totalLeads ?? 0)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Conversion Rate</div>
            <div className="text-2xl font-extrabold text-emerald-800 mt-1">
              {isLoading ? "—" : `${summary?.conversionRate ?? 0}%`}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Total Campaign Target</div>
            <div className="text-xl font-extrabold mt-1">
              {isLoading ? "—" : formatPKR(summary?.totalTarget ?? 0)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Total Raised</div>
            <div className="text-xl font-extrabold text-emerald-800 mt-1">
              {isLoading ? "—" : formatPKR(summary?.totalRaised ?? 0)}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Lead Pipeline Stage Chart</h2>
          <div className="space-y-3">
            {pipeline.map((entry) => (
              <div key={entry.stage} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{entry.stage}</span>
                  <span>{entry.count} lead(s)</span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 rounded-full"
                    style={{ width: `${Math.round((entry.count / maxStage) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            {pipeline.length === 0 && (
              <div className="text-xs text-slate-500">No lead pipeline data yet.</div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold text-sm">Campaign Target vs Raised Performance</span>
            <div className="relative">
              <input
                type="text"
                value={searchInput}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search campaigns..."
                className="h-9 w-56 rounded-lg border border-slate-200 px-3 text-sm"
              />
            </div>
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
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Loading CRM analytics...
                    </td>
                  </tr>
                ) : campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No campaigns match this search.
                    </td>
                  </tr>
                ) : (
                  campaigns.map((campaign) => {
                    const percent = Math.round(
                      (Number(campaign.raisedAmount) /
                        Math.max(1, Number(campaign.targetAmount))) *
                        100
                    );
                    return (
                      <tr key={campaign.id}>
                        <td className="px-4 py-2.5 font-bold">{campaign.name}</td>
                        <td className="px-4 py-2.5">{campaign.type}</td>
                        <td className="px-4 py-2.5">{campaign.status}</td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatPKR(campaign.targetAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-800 font-bold">
                          {formatPKR(campaign.raisedAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold">{percent}%</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {total > 0 && (
            <Pagination
              total={total}
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              isLoading={isFetching}
              itemLabel="campaigns"
            />
          )}
        </div>
      </div>
    </ErpShell>
  );
}
