"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import LookupSelect from "@/components/LookupSelect";
import { formatNum, printReport } from "@/lib/exports";
import { Eye, Loader2, Printer, Search, Users, PieChart, BookOpen } from "lucide-react";

/**
 * General Ledger — one account, every posting, running balance, plus the
 * partner (sub-ledger) and analytical (cost-centre) views of the same
 * movements. Printable on A4 or A5.
 */

interface LedgerLineRow {
  lineId: number;
  voucherId: number;
  voucherNo: string;
  voucherType: string;
  voucherDate: string;
  voucherNarration: string;
  narration: string;
  debit: number;
  credit: number;
  balance: number;
  partnerType: string;
  partnerName: string;
  costCenterName: string;
  analyticalText: string;
}

interface LedgerResponse {
  account: { id: number; code: string; name: string; type: string };
  fromDate: string;
  toDate: string;
  openingBalance: number;
  lines: LedgerLineRow[];
  totals: { debit: number; credit: number };
  closingBalance: number;
  balanceLabel: "Dr" | "Cr";
  partners: Array<{
    partnerType: string;
    partnerName: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
  analytical: Array<{
    costCenterId: number | null;
    name: string;
    debit: number;
    credit: number;
    net: number;
  }>;
  filters: { partnerType: string; partnerName: string; costCenterId: number | null };
}

const TABS = [
  { key: "ledger", label: "Account ledger", icon: BookOpen },
  { key: "partners", label: "Partner-wise", icon: Users },
  { key: "analytical", label: "Analytical / cost centres", icon: PieChart },
] as const;

const PARTNER_TYPES = [
  { value: "", label: "All partners" },
  { value: "donor", label: "Donors" },
  { value: "donee", label: "Donees / beneficiaries" },
  { value: "vendor", label: "Vendors" },
  { value: "employee", label: "Employees" },
];

export default function GeneralLedgerPage() {
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const today = new Date().toISOString().slice(0, 10);

  const [accountId, setAccountId] = useState("");
  const [from, setFrom] = useState(yearStart);
  const [to, setTo] = useState(today);
  const [partnerType, setPartnerType] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [costCenterId, setCostCenterId] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("ledger");

  const params = new URLSearchParams();
  if (accountId) params.set("accountId", accountId);
  params.set("from", from);
  params.set("to", to);
  if (partnerType) params.set("partnerType", partnerType);
  if (partnerName) params.set("partnerName", partnerName);
  if (costCenterId) params.set("costCenterId", costCenterId);

  const { data, isLoading, error, refetch, isFetching } = useQuery<LedgerResponse>({
    queryKey: ["general-ledger", params.toString()],
    enabled: Boolean(accountId),
    queryFn: async () => {
      const res = await fetch(`/api/accounting/general-ledger?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load the ledger");
      return json;
    },
  });

  const ledgerRows = useMemo(
    () =>
      (data?.lines ?? []).map((line) => ({
        voucherDate: line.voucherDate,
        voucherNo: line.voucherNo,
        type: line.voucherType,
        particulars:
          line.narration ||
          line.voucherNarration ||
          (line.partnerName ? `${line.partnerType}: ${line.partnerName}` : ""),
        partner: line.partnerName,
        analytical: line.analyticalText || line.costCenterName,
        debit: line.debit ? formatNum(line.debit) : "",
        credit: line.credit ? formatNum(line.credit) : "",
        balance: formatNum(line.balance),
      })),
    [data]
  );

  const printLedger = (paper: "A4" | "A5") => {
    if (!data) return;
    printReport({
      paper,
      title: "General Ledger",
      subtitle: `${data.account.code} — ${data.account.name} (${data.account.type})`,
      meta: [
        { label: "Period", value: `${data.fromDate} → ${data.toDate}` },
        {
          label: "Opening balance",
          value: `${formatNum(Math.abs(data.openingBalance))} ${
            data.openingBalance >= 0 ? "Dr" : "Cr"
          }`,
        },
        {
          label: "Closing balance",
          value: `${formatNum(Math.abs(data.closingBalance))} ${data.balanceLabel}`,
        },
        { label: "Postings", value: String(data.lines.length) },
        ...(data.filters.partnerType
          ? [{ label: "Partner type", value: data.filters.partnerType }]
          : []),
        ...(data.filters.partnerName
          ? [{ label: "Partner", value: data.filters.partnerName }]
          : []),
        ...(data.filters.costCenterId ? [{ label: "Cost centre", value: String(data.filters.costCenterId) }] : []),
      ],
      columns: [
        { key: "voucherDate", label: "Date" },
        { key: "voucherNo", label: "Voucher" },
        { key: "type", label: "Type" },
        { key: "particulars", label: "Particulars" },
        { key: "partner", label: "Partner" },
        { key: "analytical", label: "Analytical" },
        { key: "debit", label: "Debit", align: "right" },
        { key: "credit", label: "Credit", align: "right" },
        { key: "balance", label: "Balance", align: "right" },
      ],
      rows: ledgerRows,
      totals: {
        particulars: "Period totals",
        debit: formatNum(data.totals.debit),
        credit: formatNum(data.totals.credit),
        balance: formatNum(data.closingBalance),
      },
    });
  };

  const printPartners = (paper: "A4" | "A5") => {
    if (!data) return;
    printReport({
      paper,
      title: "Partner Analysis of the Ledger",
      subtitle: `${data.account.code} — ${data.account.name} · ${data.fromDate} → ${data.toDate}`,
      columns: [
        { key: "partnerType", label: "Type" },
        { key: "partnerName", label: "Partner" },
        { key: "debit", label: "Debit", align: "right" },
        { key: "credit", label: "Credit", align: "right" },
        { key: "balance", label: "Balance", align: "right" },
      ],
      rows: data.partners.map((partner) => ({
        partnerType: partner.partnerType || "-",
        partnerName: partner.partnerName,
        debit: formatNum(partner.debit),
        credit: formatNum(partner.credit),
        balance: formatNum(partner.balance),
      })),
      totals: {
        partnerName: "Total",
        debit: formatNum(data.totals.debit),
        credit: formatNum(data.totals.credit),
        balance: formatNum(data.closingBalance),
      },
    });
  };

  const printAnalytical = (paper: "A4" | "A5") => {
    if (!data) return;
    printReport({
      paper,
      title: "Analytical Distribution of the Ledger",
      subtitle: `${data.account.code} — ${data.account.name} · ${data.fromDate} → ${data.toDate}`,
      columns: [
        { key: "name", label: "Cost centre / fund" },
        { key: "debit", label: "Debit", align: "right" },
        { key: "credit", label: "Credit", align: "right" },
        { key: "net", label: "Net", align: "right" },
      ],
      rows: data.analytical.map((row) => ({
        name: row.name,
        debit: formatNum(row.debit),
        credit: formatNum(row.credit),
        net: formatNum(row.net),
      })),
      totals: {
        name: "Total",
        debit: formatNum(data.totals.debit),
        credit: formatNum(data.totals.credit),
        net: formatNum(data.totals.debit - data.totals.credit),
      },
      footerNote:
        "Lines carrying an analytical split are distributed to their cost centres by percentage.",
    });
  };

  const printCurrent = (paper: "A4" | "A5") =>
    tab === "partners" ? printPartners(paper) : tab === "analytical" ? printAnalytical(paper) : printLedger(paper);

  const balance = (value: number) =>
    `${formatNum(Math.abs(value))} ${value >= 0 ? "Dr" : "Cr"}`;

  return (
    <ErpShell
      title="General Ledger"
      subtitle="One account, every posting: opening balance, running balance, partner sub-ledger and analytical (cost-centre) distribution"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => printCurrent("A4")}
            disabled={!data}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-indigo-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" /> A4
          </button>
          <button
            onClick={() => printCurrent("A5")}
            disabled={!data}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-indigo-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" /> A5
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* filters */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Account *</label>
            <LookupSelect
              entity="accounts"
              value={accountId}
              onChange={setAccountId}
              placeholder="Select account from chart of accounts..."
              emptyLabel="Clear account"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">From</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">To</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Partner type</label>
            <select value={partnerType} onChange={(e) => setPartnerType(e.target.value)}>
              {PARTNER_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Cost centre / fund
            </label>
            <LookupSelect
              entity="costCenters"
              value={costCenterId}
              onChange={setCostCenterId}
              placeholder="All cost centres"
              emptyLabel="All cost centres"
            />
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Partner name</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Filter by partner name..."
                className="pl-9"
              />
            </div>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => refetch()}
              disabled={!accountId || isFetching}
              className="w-full inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-50"
            >
              {isFetching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              Show ledger
            </button>
          </div>
        </div>

        {!accountId ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            Select an account to open its general ledger.
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-rose-600">
            {(error as Error).message}
          </div>
        ) : isLoading || !data ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Building the ledger...
          </div>
        ) : (
          <>
            {/* summary */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: "Account", value: `${data.account.code} — ${data.account.name}` },
                { label: "Opening balance", value: balance(data.openingBalance) },
                { label: "Debit (period)", value: formatNum(data.totals.debit) },
                { label: "Credit (period)", value: formatNum(data.totals.credit) },
                { label: "Closing balance", value: balance(data.closingBalance) },
              ].map((card) => (
                <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">
                    {card.label}
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900 truncate">{card.value}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 bg-white border border-slate-200 rounded-xl p-1 w-fit">
              {TABS.map((entry) => {
                const Icon = entry.icon;
                return (
                  <button
                    key={entry.key}
                    onClick={() => setTab(entry.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      tab === entry.key
                        ? "bg-emerald-800 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {entry.label}
                  </button>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {tab === "ledger" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead className="bg-slate-50 border-b text-slate-600 uppercase text-[11px]">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Voucher</th>
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">Particulars</th>
                        <th className="px-3 py-2.5">Partner</th>
                        <th className="px-3 py-2.5">Analytical</th>
                        <th className="px-3 py-2.5 text-right">Debit</th>
                        <th className="px-3 py-2.5 text-right">Credit</th>
                        <th className="px-3 py-2.5 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr className="bg-emerald-50/40">
                        <td className="px-3 py-2 font-semibold" colSpan={8}>
                          Opening balance
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {balance(data.openingBalance)}
                        </td>
                      </tr>
                      {data.lines.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                            No postings in this period.
                          </td>
                        </tr>
                      ) : (
                        data.lines.map((line) => (
                          <tr key={line.lineId} className="hover:bg-emerald-50/30">
                            <td className="px-3 py-2">{line.voucherDate}</td>
                            <td className="px-3 py-2 font-mono font-semibold text-emerald-900">
                              {line.voucherNo}
                            </td>
                            <td className="px-3 py-2">{line.voucherType}</td>
                            <td className="px-3 py-2 max-w-md truncate">
                              {line.narration || line.voucherNarration}
                            </td>
                            <td className="px-3 py-2">
                              {line.partnerName ? (
                                <span>
                                  {line.partnerName}
                                  <span className="block text-[10px] uppercase text-slate-500">
                                    {line.partnerType}
                                  </span>
                                </span>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {line.analyticalText || line.costCenterName || "-"}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {line.debit ? formatNum(line.debit) : ""}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {line.credit ? formatNum(line.credit) : ""}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">
                              {formatNum(line.balance)}
                            </td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-slate-50 font-bold">
                        <td className="px-3 py-2.5" colSpan={6}>
                          Period totals
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {formatNum(data.totals.debit)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {formatNum(data.totals.credit)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {balance(data.closingBalance)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "partners" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b text-slate-600 uppercase text-[11px]">
                      <tr>
                        <th className="px-3 py-2.5">Partner type</th>
                        <th className="px-3 py-2.5">Partner</th>
                        <th className="px-3 py-2.5 text-right">Debit</th>
                        <th className="px-3 py-2.5 text-right">Credit</th>
                        <th className="px-3 py-2.5 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.partners.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-8 text-center text-slate-500">
                            No partner-tagged postings in this period.
                          </td>
                        </tr>
                      ) : (
                        data.partners.map((partner) => (
                          <tr key={`${partner.partnerType}-${partner.partnerName}`}>
                            <td className="px-3 py-2 uppercase text-[10px] text-slate-500">
                              {partner.partnerType || "-"}
                            </td>
                            <td className="px-3 py-2 font-semibold">{partner.partnerName}</td>
                            <td className="px-3 py-2 text-right font-mono">
                              {formatNum(partner.debit)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {formatNum(partner.credit)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">
                              {formatNum(partner.balance)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "analytical" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b text-slate-600 uppercase text-[11px]">
                      <tr>
                        <th className="px-3 py-2.5">Cost centre / fund</th>
                        <th className="px-3 py-2.5 text-right">Debit</th>
                        <th className="px-3 py-2.5 text-right">Credit</th>
                        <th className="px-3 py-2.5 text-right">Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.analytical.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-8 text-center text-slate-500">
                            No cost-centre or analytical distribution in this period.
                          </td>
                        </tr>
                      ) : (
                        data.analytical.map((row) => (
                          <tr key={row.name}>
                            <td className="px-3 py-2 font-semibold">{row.name}</td>
                            <td className="px-3 py-2 text-right font-mono">{formatNum(row.debit)}</td>
                            <td className="px-3 py-2 text-right font-mono">{formatNum(row.credit)}</td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">
                              {formatNum(row.net)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </ErpShell>
  );
}
