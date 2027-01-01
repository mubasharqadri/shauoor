"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Pagination from "@/components/Pagination";
import { useListQuery } from "@/hooks/use-list-query";
import ErpShell from "@/components/ErpShell";
import VoucherViewDialog from "@/components/VoucherViewDialog";
import RecordViewDialog from "@/components/RecordViewDialog";
import { useToast } from "@/components/Providers";
import { formatNum, printReport } from "@/lib/exports";
import { readJson } from "@/lib/http";
import {
  Plus,
  Sliders,
  Eye,
  Save,
  Pencil,
  Printer,
  Wallet,
  Landmark,
  X,
  Check,
  Loader2,
  FileSpreadsheet,
} from "lucide-react";

export interface PayrollSlipRow {
  id: number;
  runId: number;
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  department: string;
  designation?: string;
  basicSalary: string;
  allowances: string;
  taxAmount: string;
  loanDeduction: string;
  advanceDeduction?: string;
  otherDeductions: string;
  otherDeductionDesc?: string;
  netSalary: string;
  paymentMode?: string;
  bankName?: string;
  bankAccountNo?: string;
  remarks?: string;
  status?: string;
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

const modeOf = (slip: PayrollSlipRow) => (slip.paymentMode === "bank" ? "bank" : "cash");
const bankOf = (slip: PayrollSlipRow) =>
  modeOf(slip) === "bank" ? String(slip.bankName || "Unspecified bank") : "Cash";

export default function SalariesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [viewVoucherId, setViewVoucherId] = useState<number | null>(null);
  const [showSlabs, setShowSlabs] = useState(false);
  const [viewSlip, setViewSlip] = useState<{ run: PayrollRunRow; slip: PayrollSlipRow } | null>(
    null
  );
  const [editSlip, setEditSlip] = useState<{ run: PayrollRunRow; slip: PayrollSlipRow } | null>(
    null
  );
  const [editForm, setEditForm] = useState({
    basicSalary: "",
    allowances: "",
    taxAmount: "",
    loanDeduction: "",
    advanceDeduction: "",
    otherDeductions: "",
    otherDeductionDesc: "",
    paymentMode: "cash",
    bankName: "",
    bankAccountNo: "",
    remarks: "",
    status: "Paid",
  });
  const [paymentRun, setPaymentRun] = useState<PayrollRunRow | null>(null);
  const [paymentTab, setPaymentTab] = useState<string>("cash");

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

  const slipUrl = (slip: PayrollSlipRow, run: PayrollRunRow) => ({ slip, run });

  const openSlip = async (run: PayrollRunRow, slip: PayrollSlipRow, mode: "view" | "edit") => {
    try {
      const res = await fetch(`/api/hrm/salaries/slips/${slip.id}`);
      const json = await readJson(res);
      const detail = (res.ok ? json.row : slip) as PayrollSlipRow;
      if (mode === "view") {
        setViewSlip(slipUrl(detail, run));
      } else {
        setEditForm({
          basicSalary: String(detail.basicSalary ?? ""),
          allowances: String(detail.allowances ?? ""),
          taxAmount: String(detail.taxAmount ?? ""),
          loanDeduction: String(detail.loanDeduction ?? ""),
          advanceDeduction: String(detail.advanceDeduction ?? "0"),
          otherDeductions: String(detail.otherDeductions ?? ""),
          otherDeductionDesc: String(detail.otherDeductionDesc ?? ""),
          paymentMode: modeOf(detail),
          bankName: String(detail.bankName ?? ""),
          bankAccountNo: String(detail.bankAccountNo ?? ""),
          remarks: String(detail.remarks ?? ""),
          status: String(detail.status ?? "Paid"),
        });
        setEditSlip(slipUrl(detail, run));
      }
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const updateSlip = useMutation({
    mutationFn: async () => {
      if (!editSlip) return null;
      const res = await fetch(`/api/hrm/salaries/slips/${editSlip.slip.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Update failed");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["list"] });
      setEditSlip(null);
      toast("Salary slip updated · payroll totals recalculated");
    },
    onError: (err) => toast((err as Error).message, "error"),
  });

  /* ---------- printing ---------- */

  const printPayroll = (run: PayrollRunRow, paper: "A4" | "A5") =>
    printReport({
      paper,
      orientation: "landscape",
      title: "Monthly Payroll Register",
      subtitle: `${run.monthKey} · ${run.employeeCount} employees`,
      meta: [
        { label: "Payroll month", value: run.monthKey },
        { label: "Employees", value: String(run.employeeCount) },
        { label: "Gross payroll", value: `PKR ${formatNum(run.totalGross)}` },
        { label: "Income tax", value: `PKR ${formatNum(run.totalTax)}` },
        { label: "Deductions", value: `PKR ${formatNum(run.totalDeductions)}` },
        { label: "Net payable", value: `PKR ${formatNum(run.totalNet)}` },
      ],
      columns: [
        { key: "sr", label: "#", align: "center" },
        { key: "code", label: "Code" },
        { key: "employee", label: "Employee" },
        { key: "designation", label: "Designation" },
        { key: "department", label: "Department" },
        { key: "basic", label: "Basic", align: "right" },
        { key: "allowances", label: "Allowances", align: "right" },
        { key: "gross", label: "Gross", align: "right" },
        { key: "tax", label: "Tax", align: "right" },
        { key: "deductions", label: "Loan/Adv", align: "right" },
        { key: "other", label: "Other", align: "right" },
        { key: "net", label: "Net payable", align: "right" },
        { key: "mode", label: "Mode", align: "center" },
        { key: "bank", label: "Bank / Account" },
      ],
      rows: run.slips.map((slip, index) => ({
        sr: index + 1,
        code: slip.employeeCode,
        employee: slip.employeeName,
        designation: slip.designation ?? "",
        department: slip.department,
        basic: formatNum(slip.basicSalary),
        allowances: formatNum(slip.allowances),
        gross: formatNum(Number(slip.basicSalary) + Number(slip.allowances)),
        tax: formatNum(slip.taxAmount),
        deductions: formatNum(
          Number(slip.loanDeduction) + Number(slip.advanceDeduction ?? 0)
        ),
        other: formatNum(slip.otherDeductions),
        net: formatNum(slip.netSalary),
        mode: modeOf(slip) === "bank" ? "Bank" : "Cash",
        bank:
          modeOf(slip) === "bank"
            ? `${slip.bankName || "—"} · ${slip.bankAccountNo || "—"}`
            : "—",
      })),
      totals: {
        sr: "",
        code: "",
        employee: "TOTAL",
        basic: formatNum(
          run.slips.reduce((sum, slip) => sum + Number(slip.basicSalary), 0)
        ),
        allowances: formatNum(
          run.slips.reduce((sum, slip) => sum + Number(slip.allowances), 0)
        ),
        gross: formatNum(run.totalGross),
        tax: formatNum(run.totalTax),
        deductions: formatNum(
          run.slips.reduce(
            (sum, slip) =>
              sum + Number(slip.loanDeduction) + Number(slip.advanceDeduction ?? 0),
            0
          )
        ),
        other: formatNum(
          run.slips.reduce((sum, slip) => sum + Number(slip.otherDeductions), 0)
        ),
        net: formatNum(run.totalNet),
      },
      footerNote: `Payment split — Cash: ${run.slips.filter((s) => modeOf(s) === "cash").length} employees, Bank: ${run.slips.filter((s) => modeOf(s) === "bank").length} employees.`,
      signatures: ["Prepared by", "Accounts Officer", "Treasurer", "President"],
    });

  const paymentGroups = useMemo(() => {
    if (!paymentRun) return [];
    const groups = new Map<string, PayrollSlipRow[]>();
    for (const slip of paymentRun.slips) {
      const key = bankOf(slip);
      groups.set(key, [...(groups.get(key) ?? []), slip]);
    }
    const order = (name: string) => (name === "Cash" ? 0 : 1);
    return Array.from(groups.entries())
      .map(([name, slips]) => ({
        name,
        slips,
        total: slips.reduce((sum, slip) => sum + Number(slip.netSalary), 0),
      }))
      .sort((a, b) => order(a.name) - order(b.name) || a.name.localeCompare(b.name));
  }, [paymentRun]);

  const printPaymentGroup = (group: { name: string; slips: PayrollSlipRow[]; total: number }, paper: "A4" | "A5") => {
    if (!paymentRun) return;
    const isCash = group.name === "Cash";
    printReport({
      paper,
      orientation: "landscape",
      title: isCash ? "Cash Salary Payment Sheet" : `Bank Salary Transfer Sheet · ${group.name}`,
      subtitle: `${paymentRun.monthKey} · ${group.slips.length} employees`,
      meta: [
        { label: "Payroll month", value: paymentRun.monthKey },
        { label: "Payment channel", value: isCash ? "Cash" : `Bank · ${group.name}` },
        { label: "Employees", value: String(group.slips.length) },
        { label: "Total net amount", value: `PKR ${formatNum(group.total)}` },
      ],
      columns: isCash
        ? [
            { key: "sr", label: "#", align: "center" },
            { key: "code", label: "Code" },
            { key: "employee", label: "Employee" },
            { key: "designation", label: "Designation" },
            { key: "department", label: "Department" },
            { key: "net", label: "Net payable", align: "right" },
            { key: "received", label: "Received signature" },
          ]
        : [
            { key: "sr", label: "#", align: "center" },
            { key: "code", label: "Code" },
            { key: "employee", label: "Employee" },
            { key: "accountTitle", label: "Account title" },
            { key: "accountNo", label: "Account / IBAN" },
            { key: "net", label: "Net transferred", align: "right" },
          ],
      rows: group.slips.map((slip, index) => ({
        sr: index + 1,
        code: slip.employeeCode,
        employee: slip.employeeName,
        designation: slip.designation ?? "",
        department: slip.department,
        accountTitle: slip.employeeName,
        accountNo: slip.bankAccountNo || "—",
        net: formatNum(slip.netSalary),
        received: "",
      })),
      totals: {
        sr: "",
        code: "",
        employee: "TOTAL",
        net: formatNum(group.total),
      },
      footerNote: isCash
        ? "Cash payments must be acknowledged by the employee signature on receipt."
        : "Bank transfer advice — attach the bank acknowledgement / statement with this sheet.",
      signatures: isCash
        ? ["Prepared by", "Cashier", "Accounts Officer", "Approved by"]
        : ["Prepared by", "Accounts Officer", "Treasurer"],
    });
  };

  const printSlip = (slip: PayrollSlipRow, run: PayrollRunRow, paper: "A4" | "A5") =>
    printReport({
      paper,
      title: "Employee Salary Slip",
      subtitle: `${run.monthKey} · ${slip.employeeName} (${slip.employeeCode})`,
      meta: [
        { label: "Employee", value: slip.employeeName },
        { label: "Code", value: slip.employeeCode },
        { label: "Designation", value: slip.designation ?? "-" },
        { label: "Department", value: slip.department },
        { label: "Payroll month", value: run.monthKey },
        {
          label: "Payment mode",
          value: modeOf(slip) === "bank" ? `Bank · ${slip.bankName || "—"}` : "Cash",
        },
        { label: "Bank account", value: slip.bankAccountNo || "—" },
        { label: "Status", value: slip.status ?? "Paid" },
      ],
      columns: [
        { key: "head", label: "Earnings & Deductions" },
        { key: "type", label: "Type" },
        { key: "amount", label: "Amount (PKR)", align: "right" },
      ],
      rows: [
        { head: "Basic salary", type: "Earning", amount: formatNum(slip.basicSalary) },
        { head: "Allowances / honorarium", type: "Earning", amount: formatNum(slip.allowances) },
        {
          head: "Gross salary",
          type: "Earning",
          amount: formatNum(Number(slip.basicSalary) + Number(slip.allowances)),
        },
        { head: "Income tax (withholding)", type: "Deduction", amount: formatNum(slip.taxAmount) },
        { head: "Loan installment", type: "Deduction", amount: formatNum(slip.loanDeduction) },
        {
          head: "Advance adjustment",
          type: "Deduction",
          amount: formatNum(slip.advanceDeduction ?? 0),
        },
        {
          head: slip.otherDeductionDesc || "Other deductions",
          type: "Deduction",
          amount: formatNum(slip.otherDeductions),
        },
      ],
      totals: { head: "NET SALARY PAYABLE", type: "", amount: formatNum(slip.netSalary) },
      footerNote: slip.remarks || "This is a computer generated salary slip.",
      signatures: ["Employee signature", "Accounts", "Approved by"],
    });

  /* ---------- slip navigation ---------- */

  const viewIndex = viewSlip
    ? viewSlip.run.slips.findIndex((slip) => slip.id === viewSlip.slip.id)
    : -1;
  const prevSlip = viewIndex > 0 ? viewSlip!.run.slips[viewIndex - 1] : null;
  const nextSlip =
    viewSlip && viewIndex >= 0 && viewIndex < viewSlip.run.slips.length - 1
      ? viewSlip.run.slips[viewIndex + 1]
      : null;

  return (
    <ErpShell
      title="Salaries & Payroll"
      subtitle="Posted payroll runs, employee salary slips, A4 landscape payment lists & configured fiscal-year income tax slabs"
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
              Pakistan Income Tax Slabs (Configured Fiscal Years · Editable In-Place)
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
            runs.map((run) => {
              const cashSlips = run.slips.filter((slip) => modeOf(slip) === "cash");
              const bankSlips = run.slips.filter((slip) => modeOf(slip) === "bank");
              const bankNames = Array.from(
                new Set(bankSlips.map((slip) => String(slip.bankName || "Unspecified bank")))
              );
              return (
                <div key={run.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        Payroll Month: {run.monthKey} ({run.employeeCount} employees)
                      </div>
                      <div className="text-xs text-slate-600">
                        Gross: PKR {formatNum(run.totalGross)} · Tax: PKR {formatNum(run.totalTax)} · Net Paid:{" "}
                        <strong className="text-emerald-800">PKR {formatNum(run.totalNet)}</strong>
                        {" · "}Cash {cashSlips.length} · Bank {bankSlips.length}
                        {bankNames.length > 0 ? ` (${bankNames.length} bank${bankNames.length > 1 ? "s" : ""})` : ""}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setPaymentRun(run);
                          setPaymentTab("cash");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" /> Payment Lists
                      </button>
                      <button
                        onClick={() => printPayroll(run, "A4")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
                      >
                        <Printer className="w-3.5 h-3.5" /> Payroll A4 Landscape
                      </button>
                      <button
                        onClick={() => printPayroll(run, "A5")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Printer className="w-3.5 h-3.5" /> A5
                      </button>
                      {run.voucherId && (
                        <button
                          onClick={() => setViewVoucherId(run.voucherId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <Eye className="w-3.5 h-3.5" /> Payroll Voucher
                        </button>
                      )}
                    </div>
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
                          <th className="px-4 py-2">Payment</th>
                          <th className="px-4 py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {run.slips.map((slip) => (
                          <tr key={slip.id}>
                            <td className="px-4 py-2 font-semibold">{slip.employeeName} ({slip.employeeCode})</td>
                            <td className="px-4 py-2">{slip.department}</td>
                            <td className="px-4 py-2 text-right font-mono">{formatNum(slip.basicSalary)}</td>
                            <td className="px-4 py-2 text-right font-mono">{formatNum(slip.allowances)}</td>
                            <td className="px-4 py-2 text-right font-mono text-rose-700">{formatNum(slip.taxAmount)}</td>
                            <td className="px-4 py-2 text-right font-mono">
                              {formatNum(
                                Number(slip.loanDeduction) +
                                  Number(slip.advanceDeduction ?? 0) +
                                  Number(slip.otherDeductions)
                              )}
                            </td>
                            <td className="px-4 py-2 text-right font-mono font-bold text-emerald-900">
                              {formatNum(slip.netSalary)}
                            </td>
                            <td className="px-4 py-2">
                              {modeOf(slip) === "bank" ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800">
                                  <Landmark className="w-3 h-3" />
                                  {slip.bankName || "Bank"}
                                  <span className="font-mono text-slate-500">
                                    {slip.bankAccountNo ? `· ${slip.bankAccountNo}` : ""}
                                  </span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                  <Wallet className="w-3 h-3" /> Cash
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-right">
                              <div className="inline-flex gap-1">
                                <button
                                  onClick={() => void openSlip(run, slip, "view")}
                                  title="View salary slip"
                                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => void openSlip(run, slip, "edit")}
                                  title="Edit salary slip"
                                  className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => printSlip(slip, run, "A4")}
                                  title="Print salary slip (A4)"
                                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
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

      <RecordViewDialog
        open={Boolean(viewSlip)}
        title={viewSlip ? `${viewSlip.slip.employeeName} · Salary slip` : "Salary slip"}
        subtitle={viewSlip ? `${viewSlip.run.monthKey} · ${viewSlip.slip.employeeCode}` : ""}
        badge={
          viewSlip ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[10px] font-bold uppercase text-emerald-800">
              {modeOf(viewSlip.slip) === "bank" ? "Bank transfer" : "Cash payment"}
            </span>
          ) : null
        }
        fields={
          viewSlip
            ? [
                { label: "Employee", value: viewSlip.slip.employeeName },
                { label: "Code", value: viewSlip.slip.employeeCode },
                { label: "Designation", value: viewSlip.slip.designation || "-" },
                { label: "Department", value: viewSlip.slip.department },
                { label: "Payroll month", value: viewSlip.run.monthKey },
                { label: "Basic salary", value: formatNum(viewSlip.slip.basicSalary) },
                { label: "Allowances", value: formatNum(viewSlip.slip.allowances) },
                {
                  label: "Gross salary",
                  value: formatNum(
                    Number(viewSlip.slip.basicSalary) + Number(viewSlip.slip.allowances)
                  ),
                },
                { label: "Income tax", value: formatNum(viewSlip.slip.taxAmount) },
                { label: "Loan deduction", value: formatNum(viewSlip.slip.loanDeduction) },
                {
                  label: "Advance deduction",
                  value: formatNum(viewSlip.slip.advanceDeduction ?? 0),
                },
                {
                  label: "Other deductions",
                  value: `${formatNum(viewSlip.slip.otherDeductions)}${
                    viewSlip.slip.otherDeductionDesc ? ` · ${viewSlip.slip.otherDeductionDesc}` : ""
                  }`,
                },
                { label: "Net salary", value: formatNum(viewSlip.slip.netSalary) },
                {
                  label: "Payment mode",
                  value: modeOf(viewSlip.slip) === "bank" ? "Bank transfer" : "Cash",
                },
                { label: "Bank", value: viewSlip.slip.bankName || "-" },
                { label: "Account / IBAN", value: viewSlip.slip.bankAccountNo || "-" },
                { label: "Status", value: viewSlip.slip.status || "Paid" },
                { label: "Remarks", value: viewSlip.slip.remarks || "-" },
              ]
            : []
        }
        position={
          viewSlip && viewIndex >= 0
            ? `${viewIndex + 1} of ${viewSlip.run.slips.length}`
            : undefined
        }
        onClose={() => setViewSlip(null)}
        onPrev={
          viewSlip && prevSlip ? () => void openSlip(viewSlip.run, prevSlip, "view") : undefined
        }
        onNext={
          viewSlip && nextSlip ? () => void openSlip(viewSlip.run, nextSlip, "view") : undefined
        }
        onEdit={
          viewSlip
            ? () => {
                const target = viewSlip;
                setViewSlip(null);
                void openSlip(target.run, target.slip, "edit");
              }
            : undefined
        }
        onPrint={
          viewSlip ? (paper) => printSlip(viewSlip.slip, viewSlip.run, paper) : undefined
        }
      />

      {editSlip && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              updateSlip.mutate();
            }}
            className="entry-form bg-white rounded-2xl max-w-3xl w-full max-h-[94vh] flex flex-col shadow-2xl"
          >
            <div className="px-5 py-3 border-b flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">
                  Edit salary slip · {editSlip.slip.employeeName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {editSlip.run.monthKey} · {editSlip.slip.employeeCode} · gross & net are
                  recalculated automatically
                </p>
              </div>
              <button type="button" onClick={() => setEditSlip(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="grid sm:grid-cols-3 gap-3">
                <Num label="Basic salary" value={editForm.basicSalary} onChange={(v) => setEditForm({ ...editForm, basicSalary: v })} />
                <Num label="Allowances" value={editForm.allowances} onChange={(v) => setEditForm({ ...editForm, allowances: v })} />
                <Num label="Income tax" value={editForm.taxAmount} onChange={(v) => setEditForm({ ...editForm, taxAmount: v })} />
                <Num label="Loan deduction" value={editForm.loanDeduction} onChange={(v) => setEditForm({ ...editForm, loanDeduction: v })} />
                <Num label="Advance deduction" value={editForm.advanceDeduction} onChange={(v) => setEditForm({ ...editForm, advanceDeduction: v })} />
                <Num label="Other deductions" value={editForm.otherDeductions} onChange={(v) => setEditForm({ ...editForm, otherDeductions: v })} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap gap-6 text-xs">
                <div>
                  <span className="text-slate-500">Gross</span>
                  <div className="font-mono font-bold text-slate-900">
                    {formatNum(Number(editForm.basicSalary || 0) + Number(editForm.allowances || 0))}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Net payable</span>
                  <div className="font-mono font-bold text-emerald-800">
                    {formatNum(
                      Math.max(
                        0,
                        Number(editForm.basicSalary || 0) +
                          Number(editForm.allowances || 0) -
                          Number(editForm.taxAmount || 0) -
                          Number(editForm.loanDeduction || 0) -
                          Number(editForm.advanceDeduction || 0) -
                          Number(editForm.otherDeductions || 0)
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Payment mode
                  </label>
                  <select
                    value={editForm.paymentMode}
                    onChange={(e) => setEditForm({ ...editForm, paymentMode: e.target.value })}
                  >
                    <option value="cash">Cash</option>
                    <option value="bank">Bank transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  >
                    {["Paid", "Pending", "Hold"].map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Bank name
                  </label>
                  <input
                    value={editForm.bankName}
                    onChange={(e) => setEditForm({ ...editForm, bankName: e.target.value })}
                    placeholder="Meezan Bank"
                    disabled={editForm.paymentMode !== "bank"}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Account / IBAN number
                  </label>
                  <input
                    value={editForm.bankAccountNo}
                    onChange={(e) => setEditForm({ ...editForm, bankAccountNo: e.target.value })}
                    placeholder="PK36MEZN0000110000000001"
                    disabled={editForm.paymentMode !== "bank"}
                    className="font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Other deduction description
                  </label>
                  <input
                    value={editForm.otherDeductionDesc}
                    onChange={(e) =>
                      setEditForm({ ...editForm, otherDeductionDesc: e.target.value })
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={editForm.remarks}
                    onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t flex justify-between items-center gap-2 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={() => printSlip(editSlip.slip, editSlip.run, "A4")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print slip
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditSlip(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateSlip.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-bold disabled:opacity-60"
                >
                  {updateSlip.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Save changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {paymentRun && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-[97vw] max-w-6xl h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Salary payment lists · {paymentRun.monthKey}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {paymentRun.employeeCount} employees · Net PKR {formatNum(paymentRun.totalNet)} ·
                  cash and bank-wise sheets
                </p>
              </div>
              <button onClick={() => setPaymentRun(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b flex flex-wrap gap-2 bg-slate-50">
              {paymentGroups.map((group) => (
                <button
                  key={group.name}
                  onClick={() => setPaymentTab(group.name)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    paymentTab === group.name
                      ? "bg-emerald-800 text-white border-emerald-800"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {group.name === "Cash" ? <Wallet className="w-3.5 h-3.5" /> : <Landmark className="w-3.5 h-3.5" />}
                  {group.name}
                  <span className={paymentTab === group.name ? "text-emerald-100" : "text-slate-500"}>
                    ({group.slips.length})
                  </span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-5 space-y-4">
              {paymentGroups
                .filter((group) => group.name === paymentTab)
                .map((group) => (
                  <div key={group.name} className="space-y-3">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div className="text-xs font-bold text-slate-800">
                        {group.name === "Cash" ? "Cash payment sheet" : `Bank transfer sheet · ${group.name}`} ·{" "}
                        {group.slips.length} employees · PKR {formatNum(group.total)}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => printPaymentGroup(group, "A4")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print A4 Landscape
                        </button>
                        <button
                          onClick={() => printPaymentGroup(group, "A5")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" /> A5
                        </button>
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">Code</th>
                            <th className="px-3 py-2">Employee</th>
                            <th className="px-3 py-2">Designation</th>
                            <th className="px-3 py-2">Department</th>
                            {group.name !== "Cash" && <th className="px-3 py-2">Account / IBAN</th>}
                            <th className="px-3 py-2 text-right">Net payable</th>
                            <th className="px-3 py-2">Signature</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {group.slips.map((slip, index) => (
                            <tr key={slip.id}>
                              <td className="px-3 py-2 text-slate-500">{index + 1}</td>
                              <td className="px-3 py-2 font-mono">{slip.employeeCode}</td>
                              <td className="px-3 py-2 font-semibold">{slip.employeeName}</td>
                              <td className="px-3 py-2">{slip.designation || "-"}</td>
                              <td className="px-3 py-2">{slip.department}</td>
                              {group.name !== "Cash" && (
                                <td className="px-3 py-2 font-mono text-slate-600">
                                  {slip.bankAccountNo || "-"}
                                </td>
                              )}
                              <td className="px-3 py-2 text-right font-mono font-bold text-emerald-900">
                                {formatNum(slip.netSalary)}
                              </td>
                              <td className="px-3 py-2 text-slate-300">....................</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-emerald-50 text-emerald-900">
                            <td className="px-3 py-2 font-bold" colSpan={group.name !== "Cash" ? 6 : 5}>
                              Total
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold">
                              {formatNum(group.total)}
                            </td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                ))}
            </div>

            <div className="px-5 py-3 border-t bg-slate-50 flex justify-between gap-2">
              <button
                onClick={() => printPayroll(paymentRun, "A4")}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Full payroll register
              </button>
              <button
                onClick={() => setPaymentRun(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <VoucherViewDialog
        voucherId={viewVoucherId}
        onClose={() => setViewVoucherId(null)}
      />
    </ErpShell>
  );
}

function Num({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">{label}</label>
      <input
        type="number"
        min={0}
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="font-mono text-right"
      />
    </div>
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
