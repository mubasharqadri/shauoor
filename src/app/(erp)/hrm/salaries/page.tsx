"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Pagination from "@/components/Pagination";
import { useListQuery } from "@/hooks/use-list-query";
import ErpShell from "@/components/ErpShell";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum } from "@/lib/exports";
import { Plus, Sliders, Eye, Save } from "lucide-react";

interface PayrollSlipRow {
  id: number;
  employeeName: string;
  employeeCode: string;
  department: string;
  basicSalary: string;
  allowances: string;
  taxAmount: string;
  loanDeduction: string;
  otherDeductions: string;
  netSalary: string;
}

interface PayrollRunRow {
  id: number;
  monthKey: string;
  employeeCount: number;
  totalGross: string;
  totalTax: string;
  totalDeductions: string;
  totalNet: string;
  voucherId: number | null;
  slips: PayrollSlipRow[];
}

export default function SalariesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [showSlabs, setShowSlabs] = useState(false);

  const {
    rows: runs,
    total,
    page,
    pageSize,
    totalPages,
    isLoading,
    isFetching,
    error,
    setPage,
    setPageSize,
    refresh,
  } = useListQuery<PayrollRunRow>({ url: "/api/hrm/salaries", pageSize: 12 });

  const { data: slabsData } = useQuery({
    queryKey: ["tax-slabs"],
    queryFn: async () => (await fetch("/api/hrm/salaries/tax-slabs")).json(),
  });

  const updateSlab = useMutation({
    mutationFn: async (slab: Record<string, unknown>) => {
      const res = await fetch("/api/hrm/salaries/tax-slabs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(slab),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tax-slabs"] });
      toast("Tax slab updated");
    },
  });

  const slabs = slabsData?.rows || [];

  return (
    <ErpShell
      title="Salaries & Payroll"
      subtitle="Posted payroll runs, employee salary slips & Pakistan Finance Act 2024-25 tax slabs"
      actions={
        <div className="flex gap-2">
          <button
            onClick={() => setShowSlabs(!showSlabs)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            <Sliders className="w-3.5 h-3.5" /> Tax Slabs
          </button>
          <Link
            href="/hrm/salaries/generate"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
          >
            <Plus className="w-4 h-4" /> Generate Monthly Payroll
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {showSlabs && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Pakistan Income Tax Slabs (Finance Act 2024-25 · Editable In-Place)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Annual Min (PKR)</th>
                    <th className="px-3 py-2">Annual Max (PKR)</th>
                    <th className="px-3 py-2">Fixed Annual Tax</th>
                    <th className="px-3 py-2">Rate %</th>
                    <th className="px-3 py-2 text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {slabs.map((s: Record<string, unknown>) => (
                    <SlabRow key={String(s.id)} slab={s} onSave={(u) => updateSlab.mutate(u)} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {error ? (
            <div className="p-8 text-center text-sm text-rose-600 bg-white rounded-2xl border">
              {error}
              <button onClick={refresh} className="ml-2 underline font-semibold">Retry</button>
            </div>
          ) : isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500 bg-white rounded-2xl border">
              Loading salary runs...
            </div>
          ) : runs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 bg-white rounded-2xl border">
              No payroll runs yet. Use “Generate Monthly Payroll” to create one.
            </div>
          ) : (
            runs.map((run) => (
              <div key={run.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      Payroll Month: {run.monthKey} ({run.employeeCount} employees)
                    </div>
                    <div className="text-xs text-slate-600">
                      Gross: PKR {formatNum(run.totalGross)} · Tax: PKR {formatNum(run.totalTax)} · Net Paid:{" "}
                      <strong className="text-emerald-800">PKR {formatNum(run.totalNet)}</strong>
                    </div>
                  </div>
                  {run.voucherId && (
                    <button
                      onClick={() => setViewVoucherId(run.voucherId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Payroll Voucher
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2">Employee</th>
                        <th className="px-4 py-2">Dept</th>
                        <th className="px-4 py-2 text-right">Basic</th>
                        <th className="px-4 py-2 text-right">Allowances</th>
                        <th className="px-4 py-2 text-right">Income Tax</th>
                        <th className="px-4 py-2 text-right">Loan/Other Ded</th>
                        <th className="px-4 py-2 text-right">Net Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {run.slips.map((sl) => (
                        <tr key={sl.id}>
                          <td className="px-4 py-2 font-semibold">{sl.employeeName} ({sl.employeeCode})</td>
                          <td className="px-4 py-2">{sl.department}</td>
                          <td className="px-4 py-2 text-right font-mono">{formatNum(sl.basicSalary)}</td>
                          <td className="px-4 py-2 text-right font-mono">{formatNum(sl.allowances)}</td>
                          <td className="px-4 py-2 text-right font-mono text-rose-700">{formatNum(sl.taxAmount)}</td>
                          <td className="px-4 py-2 text-right font-mono">
                            {formatNum(Number(sl.loanDeduction) + Number(sl.otherDeductions))}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-bold text-emerald-900">
                            {formatNum(sl.netSalary)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}

          {total > 0 && (
            <Pagination
              total={total}
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              isLoading={isFetching}
              itemLabel="payroll runs"
            />
          )}
        </div>
      </div>

      <VoucherViewDialog
        voucherId={viewVoucherId}
        onClose={() => setViewVoucherId(null)}
      />
    </ErpShell>
  );
}

function SlabRow({
  slab,
  onSave,
}: {
  slab: Record<string, unknown>;
  onSave: (u: Record<string, unknown>) => void;
}) {
  const [st, setSt] = useState({
    id: slab.id,
    minIncome: String(slab.minIncome),
    maxIncome: String(slab.maxIncome),
    fixedTax: String(slab.fixedTax),
    ratePercent: String(slab.ratePercent),
  });
  return (
    <tr>
      <td className="px-3 py-1.5"><input value={st.minIncome} onChange={(e) => setSt({ ...st, minIncome: e.target.value })} className="w-28 border rounded px-2 py-1 text-xs font-mono" /></td>
      <td className="px-3 py-1.5"><input value={st.maxIncome} onChange={(e) => setSt({ ...st, maxIncome: e.target.value })} className="w-28 border rounded px-2 py-1 text-xs font-mono" /></td>
      <td className="px-3 py-1.5"><input value={st.fixedTax} onChange={(e) => setSt({ ...st, fixedTax: e.target.value })} className="w-24 border rounded px-2 py-1 text-xs font-mono" /></td>
      <td className="px-3 py-1.5"><input value={st.ratePercent} onChange={(e) => setSt({ ...st, ratePercent: e.target.value })} className="w-16 border rounded px-2 py-1 text-xs font-mono" /></td>
      <td className="px-3 py-1.5 text-right">
        <button onClick={() => onSave(st)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-800 text-white text-[11px] font-semibold">
          <Save className="w-3 h-3" /> Save
        </button>
      </td>
    </tr>
  );
}
