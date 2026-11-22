"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { formatNum } from "@/lib/exports";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";

interface PreviewLine {
  employeeId: number;
  code: string;
  fullName: string;
  department: string;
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
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));
  const [lines, setLines] = useState<PreviewLine[]>([]);
  const [posting, setPosting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["payroll-preview", monthKey],
    queryFn: async () =>
      (await fetch(`/api/hrm/salaries/generate?monthKey=${monthKey}`)).json(),
  });

  useEffect(() => {
    if (data?.preview) setLines(data.preview);
  }, [data?.preview]);

  const updateLine = (idx: number, patch: Partial<PreviewLine>) => {
    setLines((prev) => {
      const next = [...prev];
      const cur = { ...next[idx], ...patch };
      cur.grossSalary = Number(cur.basicSalary || 0) + Number(cur.allowances || 0);
      cur.netSalary = Math.max(
        0,
        cur.grossSalary -
          Number(cur.taxAmount || 0) -
          Number(cur.loanDeduction || 0) -
          Number(cur.advanceDeduction || 0) -
          Number(cur.otherDeductions || 0)
      );
      next[idx] = cur;
      return next;
    });
  };

  const handlePost = async () => {
    setPosting(true);
    try {
      const res = await fetch("/api/hrm/salaries/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthKey, lines }),
      });
      const json = await res.json();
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
              onChange={(e) => setMonthKey(e.target.value)}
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
