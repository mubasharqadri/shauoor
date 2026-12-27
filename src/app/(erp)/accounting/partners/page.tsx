"use client";

import React, { useState } from "react";
import ErpShell from "@/components/ErpShell";
import Pagination from "@/components/Pagination";
import { useListQuery, type ListResponse } from "@/hooks/use-list-query";
import { formatNum, printReport } from "@/lib/exports";
import { CheckCircle2, ChevronDown, ChevronRight, Printer, Search } from "lucide-react";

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

  /** Full partner list (page) printed on A4/A5. */
  const printPartnerList = (paper: "A4" | "A5") => {
    if (!response) return;
    printReport({
      paper,
      title: "Partner Subledger",
      subtitle: `${TABS.find((entry) => entry.key === tab)?.label ?? ""} · ${
        response.controlAccount
      }`,
      meta: [
        { label: "Control balance", value: formatNum(response.controlBalance) },
        { label: "Subledger total", value: formatNum(response.subledgerTotal) },
        {
          label: "Reconciliation",
          value: response.reconciled ? "Matched" : `Difference ${formatNum(response.difference)}`,
        },
      ],
      columns: [
        { key: "name", label: "Partner" },
        { key: "subtitle", label: "Details" },
        { key: "debit", label: "Total debit", align: "right" },
        { key: "credit", label: "Total credit", align: "right" },
        { key: "balance", label: "Balance", align: "right" },
      ],
      rows: rows.map((partner) => ({
        name: partner.name,
        subtitle: partner.subtitle || "",
        debit: formatNum(partner.totalDebit),
        credit: formatNum(partner.totalCredit),
        balance: formatNum(partner.balance),
      })),
      totals: {
        name: "Total",
        debit: formatNum(rows.reduce((sum, row) => sum + Number(row.totalDebit || 0), 0)),
        credit: formatNum(rows.reduce((sum, row) => sum + Number(row.totalCredit || 0), 0)),
        balance: formatNum(rows.reduce((sum, row) => sum + Number(row.balance || 0), 0)),
      },
      footerNote: "Amounts are taken from posted vouchers; cancelled vouchers are excluded.",
    });
  };

  /** Detailed statement of one partner — every voucher line with a running balance. */
  const printPartnerDetail = (partner: PartnerRow, paper: "A4" | "A5") => {
    let running = 0;
    const statement = partner.transactions.map((txn) => {
      running += Number(txn.debit || 0) - Number(txn.credit || 0);
      return {
        voucherNo: txn.voucherNo,
        voucherDate: txn.voucherDate,
        narration: txn.narration,
        debit: Number(txn.debit || 0) ? formatNum(txn.debit) : "",
        credit: Number(txn.credit || 0) ? formatNum(txn.credit) : "",
        balance: formatNum(running),
      };
    });

    printReport({
      paper,
      title: "Partner Ledger Statement",
      subtitle: `${partner.name}${partner.subtitle ? ` · ${partner.subtitle}` : ""}`,
      meta: [
        { label: "Partner class", value: TABS.find((entry) => entry.key === tab)?.label ?? "-" },
        { label: "Control account", value: response?.controlAccount ?? "-" },
        { label: "Total debit", value: formatNum(partner.totalDebit) },
        { label: "Total credit", value: formatNum(partner.totalCredit) },
        { label: "Closing balance", value: formatNum(partner.balance) },
      ],
      columns: [
        { key: "voucherNo", label: "Voucher" },
        { key: "voucherDate", label: "Date" },
        { key: "narration", label: "Narration" },
        { key: "debit", label: "Debit", align: "right" },
        { key: "credit", label: "Credit", align: "right" },
        { key: "balance", label: "Balance", align: "right" },
      ],
      rows: statement,
      totals: {
        narration: "Closing balance",
        debit: formatNum(partner.totalDebit),
        credit: formatNum(partner.totalCredit),
        balance: formatNum(partner.balance),
      },
      footerNote: "Latest transactions for this partner, in voucher date order.",
    });
  };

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

          <div className="flex items-center gap-2">
            <button
              onClick={() => printPartnerList("A4")}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-indigo-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              <Printer className="w-3.5 h-3.5" /> List A4
            </button>
            <button
              onClick={() => printPartnerList("A5")}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-indigo-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              <Printer className="w-3.5 h-3.5" /> List A5
            </button>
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
                                <div className="flex items-center justify-end gap-2 pb-2">
                                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                                    Print statement
                                  </span>
                                  <button
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      printPartnerDetail(partner, "A4");
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-bold text-indigo-700"
                                  >
                                    <Printer className="w-3 h-3" /> A4
                                  </button>
                                  <button
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      printPartnerDetail(partner, "A5");
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-bold text-indigo-700"
                                  >
                                    <Printer className="w-3 h-3" /> A5
                                  </button>
                                </div>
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
