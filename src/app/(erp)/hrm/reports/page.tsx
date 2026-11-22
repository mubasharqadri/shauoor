"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import ExportButtons from "@/components/ExportButtons";
import { formatNum } from "@/lib/exports";

export default function HrmReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["hrm-reports"],
    queryFn: async () => (await fetch("/api/hrm/reports")).json(),
  });

  const payrollByDept = data?.payrollByDept || [];
  const attendanceSummary = data?.attendanceSummary || [];
  const leaveBalance = data?.leaveBalance || [];
  const outstandingLoans = data?.outstandingLoans || [];

  return (
    <ErpShell
      title="HRM Reports"
      subtitle="Payroll by department, attendance summary, leave balance & outstanding staff loans"
      actions={
        <ExportButtons
          title="Payroll By Department"
          filename="payroll-by-department"
          columns={[
            { key: "department", label: "Department" },
            { key: "headcount", label: "Staff Count" },
            { key: "totalSalary", label: "Monthly Payroll (PKR)" },
          ]}
          rows={payrollByDept}
        />
      }
    >
      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading HRM reports...</div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm">
              Payroll by Department
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5 text-right">Headcount</th>
                  <th className="px-4 py-2.5 text-right">Monthly Salary (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrollByDept.map((d: { department: string; headcount: number; totalSalary: number }) => (
                  <tr key={d.department}>
                    <td className="px-4 py-2.5 font-semibold">{d.department}</td>
                    <td className="px-4 py-2.5 text-right">{d.headcount}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-900">
                      {formatNum(d.totalSalary)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm">
              Outstanding Staff Loans
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5 text-right">Monthly Ded</th>
                  <th className="px-4 py-2.5 text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outstandingLoans.map((l: { id: number; employeeName: string; monthlyDeduction: string; remainingAmount: string }) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-semibold">{l.employeeName}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNum(l.monthlyDeduction)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-amber-800">{formatNum(l.remainingAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm">
              Attendance Summary
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5 text-right">Present</th>
                  <th className="px-4 py-2.5 text-right">Late</th>
                  <th className="px-4 py-2.5 text-right">Remote</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceSummary.map((a: { code: string; fullName: string; present: number; late: number; remote: number }) => (
                  <tr key={a.code}>
                    <td className="px-4 py-2.5 font-semibold">{a.fullName}</td>
                    <td className="px-4 py-2.5 text-right">{a.present}</td>
                    <td className="px-4 py-2.5 text-right text-amber-700">{a.late}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-700">{a.remote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm">
              Leave Balance Summary
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5 text-right">Entitlement</th>
                  <th className="px-4 py-2.5 text-right">Taken</th>
                  <th className="px-4 py-2.5 text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaveBalance.map((l: { code: string; fullName: string; annualEntitlement: number; takenDays: number; remainingDays: number }) => (
                  <tr key={l.code}>
                    <td className="px-4 py-2.5 font-semibold">{l.fullName}</td>
                    <td className="px-4 py-2.5 text-right">{l.annualEntitlement}</td>
                    <td className="px-4 py-2.5 text-right">{l.takenDays}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-emerald-800">{l.remainingDays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ErpShell>
  );
}
