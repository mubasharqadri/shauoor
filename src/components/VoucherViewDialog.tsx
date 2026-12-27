"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Printer } from "lucide-react";
import { amountInWords, formatNum, printVoucherA4 } from "@/lib/exports";
import { readJson } from "@/lib/http";

interface VoucherLineData {
  id: number;
  lineNo: number;
  accountCode: string;
  accountName: string;
  debit: string;
  credit: string;
  narration: string;
  partnerType?: string;
  partnerName?: string;
  costCenterName?: string;
  analytical?: Array<{
    costCenterName: string;
    percentage: string;
    amount: string;
  }>;
}

interface VoucherDetail {
  id: number;
  voucherNo: string;
  voucherType: string;
  voucherDate: string;
  narration: string;
  totalDebit: string;
  totalCredit: string;
  status: string;
  createdBy: string;
  lines: VoucherLineData[];
}

export default function VoucherViewDialog({
  voucherId,
  onClose,
}: {
  voucherId: number | null;
  onClose: () => void;
}) {
  const { data, isLoading } = useQuery<{ row: VoucherDetail }>({
    queryKey: ["voucher-detail", voucherId],
    enabled: Boolean(voucherId),
    queryFn: async () => {
      const res = await fetch(`/api/accounting/vouchers/${voucherId}`);
      if (!res.ok) throw new Error("Failed to load voucher");
      return readJson(res);
    },
  });

  if (!voucherId) return null;
  const v = data?.row;

  const handlePrint = (paper: "A4" | "A5" = "A4") => {
    if (!v) return;
    printVoucherA4(
      {
      voucherNo: v.voucherNo,
      voucherType: v.voucherType,
      voucherDate: v.voucherDate,
      narration: v.narration,
      totalDebit: Number(v.totalDebit),
      totalCredit: Number(v.totalCredit),
      status: v.status,
      lines: v.lines.map((l) => ({
        accountCode: l.accountCode,
        accountName: l.accountName,
        debit: Number(l.debit),
        credit: Number(l.credit),
        narration: l.narration,
        partnerName: l.partnerName,
        analyticalText:
          l.analytical && l.analytical.length > 0
            ? l.analytical
                .map((a) => `${a.costCenterName} (${a.percentage}%)`)
                .join(", ")
            : l.costCenterName || "",
        })),
      },
      { paper }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-5xl w-full max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {v ? `Voucher ${v.voucherNo}` : "Double-Entry Voucher"}
            </h3>
            {v && (
              <p className="text-xs text-slate-500">
                Type: {v.voucherType} · Date: {v.voucherDate} · Status:{" "}
                <span className="uppercase font-semibold">{v.status}</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {v && (
              <>
                <button
                  onClick={() => handlePrint("A4")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
                >
                  <Printer className="w-3.5 h-3.5" /> A4
                </button>
                <button
                  onClick={() => handlePrint("A5")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  <Printer className="w-3.5 h-3.5" /> A5
                </button>
              </>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading double-entry ledger lines...</div>
          ) : !v ? (
            <div className="py-8 text-center text-sm text-rose-600">Voucher not found.</div>
          ) : (
            <>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
                <div>
                  <span className="font-semibold text-slate-700">Narration: </span>
                  <span className="text-slate-900">{v.narration || "-"}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Amount in Words: </span>
                  <span className="font-semibold text-emerald-900">
                    {amountInWords(v.totalDebit)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-emerald-950 text-white">
                    <tr>
                      <th className="px-3 py-2 text-left">#</th>
                      <th className="px-3 py-2 text-left">Account</th>
                      <th className="px-3 py-2 text-left">Narration & Cost Centers</th>
                      <th className="px-3 py-2 text-right">Debit (PKR)</th>
                      <th className="px-3 py-2 text-right">Credit (PKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {v.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 text-slate-500">{l.lineNo}</td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">
                            {l.accountCode} — {l.accountName}
                          </div>
                          {l.partnerName && (
                            <div className="text-[11px] text-emerald-700">
                              Subledger ({l.partnerType}): {l.partnerName}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          <div>{l.narration}</div>
                          {l.analytical && l.analytical.length > 0 ? (
                            <div className="text-[11px] text-amber-800 mt-0.5">
                              Analytical:{" "}
                              {l.analytical
                                .map((a) => `${a.costCenterName} (${a.percentage}%)`)
                                .join(" · ")}
                            </div>
                          ) : l.costCenterName ? (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Cost Center: {l.costCenterName}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {Number(l.debit) > 0 ? formatNum(l.debit) : "-"}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {Number(l.credit) > 0 ? formatNum(l.credit) : "-"}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-bold">
                      <td colSpan={3} className="px-3 py-2.5 text-right text-slate-800">
                        TOTAL
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-900">
                        {formatNum(v.totalDebit)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-900">
                        {formatNum(v.totalCredit)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
