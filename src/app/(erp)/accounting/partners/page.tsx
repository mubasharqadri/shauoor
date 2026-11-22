"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { formatNum } from "@/lib/exports";
import { CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";

export default function PartnerLedgerPage() {
  const [tab, setTab] = useState<"donors" | "donees" | "vendors">("donors");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["partner-ledger"],
    queryFn: async () => (await fetch("/api/accounting/partners")).json(),
  });

  const section = data?.[tab];

  return (
    <ErpShell
      title="Partner Subledger & Control Reconciliation"
      subtitle="Odoo/SAP-style GL Control Account vs Partner Subledger reconciliation"
    >
      <div className="space-y-4">
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
          {[
            { key: "donors", label: "Donors (Receivable Control 1100)" },
            { key: "donees", label: "Donees (Payable Control 2000)" },
            { key: "vendors", label: "Vendors (Payable Control 2200)" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key as "donors" | "donees" | "vendors")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t.key ? "bg-emerald-800 text-white" : "text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isLoading || !section ? (
          <div className="p-8 bg-white rounded-2xl border text-center text-sm text-slate-500">
            Reconciling partner subledger...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">GL Control Account</div>
                <div className="text-sm font-bold mt-1">{section.controlAccount}</div>
              </div>
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Control Balance</div>
                <div className="text-lg font-extrabold font-mono mt-1">{formatNum(section.controlBalance)}</div>
              </div>
              <div className="bg-white rounded-2xl border p-4">
                <div className="text-xs text-slate-500">Subledger Total</div>
                <div className="text-lg font-extrabold font-mono mt-1">{formatNum(section.subledgerTotal)}</div>
              </div>
              <div className="bg-white rounded-2xl border p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Reconciliation</div>
                  <div className="text-sm font-bold text-emerald-800 mt-1">
                    {section.reconciled ? "Matched ✓" : `Diff: ${formatNum(section.difference)}`}
                  </div>
                </div>
                {section.reconciled && <CheckCircle2 className="w-6 h-6 text-emerald-700" />}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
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
                  {section.partners.map((p: {
                    id: number;
                    name: string;
                    subtitle: string;
                    totalDebit: number;
                    totalCredit: number;
                    balance: number;
                    transactions: Array<{ voucherNo: string; voucherDate: string; narration: string; debit: string; credit: string }>;
                  }) => (
                    <React.Fragment key={p.id}>
                      <tr
                        onClick={() => setExpanded((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="px-4 py-3 font-bold flex items-center gap-1.5">
                          {expanded[p.id] ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          {p.name}
                        </td>
                        <td className="px-4 py-3 text-slate-500">{p.subtitle}</td>
                        <td className="px-4 py-3 text-right font-mono">{formatNum(p.totalDebit)}</td>
                        <td className="px-4 py-3 text-right font-mono">{formatNum(p.totalCredit)}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-900">
                          {formatNum(p.balance)}
                        </td>
                      </tr>
                      {expanded[p.id] && (
                        <tr>
                          <td colSpan={5} className="bg-slate-50 px-8 py-3">
                            {p.transactions.length === 0 ? (
                              <div className="text-[11px] text-slate-500">No ledger transactions recorded.</div>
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
                                  {p.transactions.map((t, idx) => (
                                    <tr key={idx}>
                                      <td className="py-1 font-mono font-semibold">{t.voucherNo}</td>
                                      <td className="py-1">{t.voucherDate}</td>
                                      <td className="py-1">{t.narration}</td>
                                      <td className="py-1 text-right font-mono">{formatNum(t.debit)}</td>
                                      <td className="py-1 text-right font-mono">{formatNum(t.credit)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
