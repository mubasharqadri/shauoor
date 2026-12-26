"use client";

import React, { useState } from "react";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import { useListQuery, type ListResponse } from "@/hooks/use-list-query";
import { formatNum } from "@/lib/exports";
import { CheckCircle2, ChevronDown, ChevronRight, Search } from "lucide-react";

interface PartnerRow {
  id: number;
  name: string;
  subtitle: string;
  totalDebit: number;
  totalCredit: number;
  balance: number;
  transactions: Array<{
    voucherNo: string;
    voucherDate: string;
    narration: string;
    debit: string;
    credit: string;
  }>;
}

interface PartnerResponse extends ListResponse<PartnerRow> {
  controlAccount: string;
  controlBalance: number;
  subledgerTotal: number;
  difference: number;
  reconciled: boolean;
}

const TABS = [
  { key: "donors", label: "Donors (Receivable Control)" },
  { key: "donees", label: "Donees (Payable Control)" },
  { key: "vendors", label: "Vendors (Payable Control)" },
] as const;

export default function PartnerLedgerPage() {
  const [tab, setTab] = useState<"donors" | "donees" | "vendors">("donors");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const {
    rows,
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
    response,
  } = useListQuery<PartnerRow, PartnerResponse>({
    url: `/api/accounting/partners?type=${tab}`,
    pageSize: 50,
  });

  return (
    <ErpShell
      title="Partner Subledger & Control Reconciliation"
      subtitle="GL control account vs partner subledger reconciliation, calculated directly in PostgreSQL"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                  setExpanded({});
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === t.key ? "bg-emerald-800 text-white" : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search partner name, code or NTN..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        {error ? (
          <div className="p-6 bg-white rounded-2xl border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        ) : isLoading || !response ? (
          <div className="p-8 bg-white rounded-2xl border text-center text-sm text-slate-500">
            Reconciling partner subledger...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">GL Control Account</div>
                <div className="text-sm font-bold mt-1">{response.controlAccount}</div>
              </div>
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Control Balance</div>
                <div className="text-lg font-extrabold font-mono mt-1">
                  {formatNum(response.controlBalance)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Subledger Total</div>
                <div className="text-lg font-extrabold font-mono mt-1">
                  {formatNum(response.subledgerTotal)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Reconciliation</div>
                  <div className="text-sm font-bold text-emerald-800 mt-1">
                    {response.reconciled
                      ? "Matched ✓"
                      : `Diff: ${formatNum(response.difference)}`}
                  </div>
                </div>
                {response.reconciled && (
                  <CheckCircle2 className="w-6 h-6 text-emerald-700" />
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Partner</th>
                      <th className="px-4 py-3">Details</th>
                      <th className="px-4 py-3 text-right">Total Debit</th>
                      <th className="px-4 py-3 text-right">Total Credit</th>
                      <th className="px-4 py-3 text-right">Subledger Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                          No partners match the current search.
                        </td>
                      </tr>
                    ) : (
                      rows.map((partner) => (
                        <React.Fragment key={partner.id}>
                          <tr
                            onClick={() =>
                              setExpanded((prev) => ({
                                ...prev,
                                [partner.id]: !prev[partner.id],
                              }))
                            }
                            className="hover:bg-slate-50 cursor-pointer"
                          >
                            <td className="px-4 py-3 font-bold flex items-center gap-1.5">
                              {expanded[partner.id] ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                              {partner.name}
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {partner.subtitle || "-"}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">
                              {formatNum(partner.totalDebit)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">
                              {formatNum(partner.totalCredit)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-emerald-900">
                              {formatNum(partner.balance)}
                            </td>
                          </tr>
                          {expanded[partner.id] && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50 px-8 py-3">
                                {partner.transactions.length === 0 ? (
                                  <div className="text-[11px] text-slate-500">
                                    No ledger transactions recorded.
                                  </div>
                                ) : (
                                  <table className="w-full text-[11px]">
                                    <thead>
                                      <tr className="text-slate-500 border-b">
                                        <th className="py-1 text-left">Voucher</th>
                                        <th className="py-1 text-left">Date</th>
                                        <th className="py-1 text-left">Narration</th>
                                        <th className="py-1 text-right">Debit</th>
                                        <th className="py-1 text-right">Credit</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {partner.transactions.map((txn, index) => (
                                        <tr key={`${partner.id}-${index}`}>
                                          <td className="py-1 font-mono font-semibold">
                                            {txn.voucherNo}
                                          </td>
                                          <td className="py-1">{txn.voucherDate}</td>
                                          <td className="py-1">{txn.narration}</td>
                                          <td className="py-1 text-right font-mono">
                                            {formatNum(txn.debit)}
                                          </td>
                                          <td className="py-1 text-right font-mono">
                                            {formatNum(txn.credit)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                total={total}
                page={page}
                pageSize={pageSize}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                isLoading={isFetching}
                itemLabel="partners"
              />
            </div>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
