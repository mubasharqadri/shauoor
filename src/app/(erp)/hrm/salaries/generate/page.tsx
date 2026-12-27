"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { formatNum } from "@/lib/exports";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { readJson } from "@/lib/http";

interface PreviewLine {
  employeeId: number;
  code: string;
  fullName: string;
  department: string;
  designation?: string;
  paymentMode?: string;
  bankName?: string;
  bankAccountNo?: string;
  basicSalary: number;
  allowances: number;
  otherDeductions: number;
  otherDeductionDesc: string;
  taxAmount: number;
  loanDeduction: number;
  advanceDeduction: number;
  grossSalary: number;
  netSalary: number;
}

export default function GeneratePayrollPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [monthKey, setMonthKey] = useState(
    () => new Date().toISOString().slice(0, 7)
  );
  /**
   * Edits are stored per employee instead of copying the preview into state.
   * Changing the month therefore always shows fresh server figures, and no
   * effect is needed to keep React state in sync with query data.
   */
  const [overrides, setOverrides] = useState<
    Record<number, Partial<PreviewLine>>
  >({});
  const [posting, setPosting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["payroll-preview", monthKey],
    queryFn: async () =>
      (await fetch(`/api/hrm/salaries/generate?monthKey=${monthKey}`)).json(),
  });

  const lines = useMemo<PreviewLine[]>(() => {
    const preview = (data?.preview ?? []) as PreviewLine[];
    return preview.map((line) => {
      const merged = { ...line, ...(overrides[line.employeeId] ?? {}) };
      const grossSalary =
        Number(merged.basicSalary || 0) + Number(merged.allowances || 0);
      const netSalary = Math.max(
        0,
        grossSalary -
          Number(merged.taxAmount || 0) -
          Number(merged.loanDeduction || 0) -
          Number(merged.advanceDeduction || 0) -
          Number(merged.otherDeductions || 0)
      );
      return { ...merged, grossSalary, netSalary };
    });
  }, [data?.preview, overrides]);

  const updateLine = (idx: number, patch: Partial<PreviewLine>) => {
    const employeeId = lines[idx]?.employeeId;
    if (!employeeId) return;
    setOverrides((prev) => ({ ...prev, [employeeId]: { ...prev[employeeId], ...patch } }));
  };

  const handlePost = async () => {
    setPosting(true);
    try {
      const res = await fetch("/api/hrm/salaries/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthKey, lines }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed");
      toast(`Payroll ${monthKey} posted! Voucher: ${json.voucher?.voucherNo || ""}`);
      router.push("/hrm/salaries");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setPosting(false);
    }
  };

  const totalNet = lines.reduce((s, l) => s + l.netSalary, 0);

  return (
    <ErpShell
      title="Generate Monthly Payroll"
      subtitle="Preview active staff, adjust allowances/deductions & post Pakistan income-tax compliant payroll"
      actions={
        <Link
          href="/hrm/salaries"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Runs
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Payroll Month:</label>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => {
                setMonthKey(e.target.value);
                setOverrides({});
              }}
              className="h-9 rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs text-slate-600">
              Total Net Payout:{" "}
              <strong className="text-base text-emerald-900 font-mono">
                PKR {formatNum(totalNet)}
              </strong>
            </div>
            <button
              onClick={handlePost}
              disabled={posting || lines.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {posting ? "Posting..." : "Post Payroll & BPV Voucher"}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Calculating tax slabs & loans...</div>
          ) : (
            <div className="overflow-x-auto sticky-hscroll">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-3">Employee</th>
                    <th className="px-3 py-3">Payment Mode</th>
                    <th className="px-3 py-3">Bank / Account No.</th>
                    <th className="px-3 py-3">Basic</th>
                    <th className="px-3 py-3">Allowances</th>
                    <th className="px-3 py-3">Tax (FY 24-25)</th>
                    <th className="px-3 py-3">Loan/Adv Ded</th>
                    <th className="px-3 py-3">Other Ded</th>
                    <th className="px-3 py-3">Deduction Desc</th>
                    <th className="px-3 py-3 text-right">Net Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((l, idx) => (
                    <tr key={l.employeeId}>
                      <td className="px-3 py-2.5 font-semibold">
                        {l.fullName} ({l.code})
                        <div className="text-[10px] text-slate-500">{l.department}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={l.paymentMode ?? "cash"}
                          onChange={(e) => updateLine(idx, { paymentMode: e.target.value })}
                          className="border rounded px-2 py-1 text-xs bg-white"
                        >
                          <option value="cash">Cash</option>
                          <option value="bank">Bank</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={l.bankName ?? ""}
                            onChange={(e) => updateLine(idx, { bankName: e.target.value })}
                            placeholder="Bank name"
                            disabled={(l.paymentMode ?? "cash") !== "bank"}
                            className="w-32 border rounded px-2 py-1 text-xs disabled:bg-slate-50"
                          />
                          <input
                            type="text"
                            value={l.bankAccountNo ?? ""}
                            onChange={(e) => updateLine(idx, { bankAccountNo: e.target.value })}
                            placeholder="Account / IBAN"
                            disabled={(l.paymentMode ?? "cash") !== "bank"}
                            className="w-36 border rounded px-2 py-1 text-xs font-mono disabled:bg-slate-50"
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono">{formatNum(l.basicSalary)}</td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          value={l.allowances}
                          onChange={(e) => updateLine(idx, { allowances: Number(e.target.value) })}
                          className="w-24 border rounded px-2 py-1 text-xs font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5 font-mono text-rose-700">{formatNum(l.taxAmount)}</td>
                      <td className="px-3 py-2.5 font-mono">
                        {formatNum(l.loanDeduction + l.advanceDeduction)}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          value={l.otherDeductions}
                          onChange={(e) => updateLine(idx, { otherDeductions: Number(e.target.value) })}
                          className="w-24 border rounded px-2 py-1 text-xs font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={l.otherDeductionDesc}
                          onChange={(e) => updateLine(idx, { otherDeductionDesc: e.target.value })}
                          placeholder="Reason..."
                          className="w-36 border rounded px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-900">
                        {formatNum(l.netSalary)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ErpShell>
  );
}
