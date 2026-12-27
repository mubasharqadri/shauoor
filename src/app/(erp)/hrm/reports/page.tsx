"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ErpShell from "@/components/ErpShell";
import { formatNum, printReport, type PrintReportColumn } from "@/lib/exports";
import { Printer, Users, Clock, Wallet, Landmark, BarChart3, Loader2 } from "lucide-react";

type Paper = "A4" | "A5";

interface PrintRequest {
  title: string;
  subtitle?: string;
  meta?: Array<{ label: string; value: string }>;
  columns: PrintReportColumn[];
  rows: Array<Record<string, string | number | null | undefined>>;
  totals?: Record<string, string | number | null | undefined>;
  orientation?: "portrait" | "landscape";
  footerNote?: string;
}

const money = (value: unknown) => formatNum(String(value ?? "0"));

function ReportCard({
  title,
  subtitle,
  request,
  children,
}: {
  title: string;
  subtitle?: string;
  request: PrintRequest;
  children: React.ReactNode;
}) {
  const doPrint = (paper: Paper) =>
    printReport({
      ...request,
      paper,
      orientation: request.orientation ?? "portrait",
      signatures:
        request.orientation === "landscape"
          ? ["Prepared by", "HR Officer", "Accounts", "Approved by"]
          : undefined,
    });

  return (
    <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
        <div className="min-w-0">
          <div className="font-bold text-sm text-slate-900 truncate">{title}</div>
          {subtitle && <div className="text-[11px] text-slate-500 truncate">{subtitle}</div>}
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button
            onClick={() => doPrint("A4")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-[11px] font-semibold hover:bg-emerald-900"
          >
            <Printer className="w-3 h-3" /> A4
          </button>
          <button
            onClick={() => doPrint("A5")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Printer className="w-3 h-3" /> A5
          </button>
        </div>
      </div>
      <div className="overflow-x-auto flex-1">{children}</div>
    </section>
  );
}

const Th = ({ children, right }: { children: React.ReactNode; right?: boolean }) => (
  <th className={`px-3 py-2 ${right ? "text-right" : ""}`}>{children}</th>
);

export default function HrmReportsPage() {
  const [tab, setTab] = useState<"headcount" | "attendance" | "payments" | "staff">("headcount");

  const { data, isLoading } = useQuery({
    queryKey: ["hrm-reports"],
    queryFn: async () => (await fetch("/api/hrm/reports")).json(),
  });

  const payrollByDept: Array<{ department: string; headcount: number; totalSalary: number }> =
    data?.payrollByDept || [];
  const attendanceSummary: Array<{
    code: string;
    fullName: string;
    department: string;
    present: number;
    late: number;
    absent: number;
    remote: number;
    halfDay: number;
    lateMinutes: number;
    totalLogs: number;
  }> = data?.attendanceSummary || [];
  const leaveBalance: Array<{
    code: string;
    fullName: string;
    department: string;
    annualEntitlement: number;
    takenDays: number;
    remainingDays: number;
  }> = data?.leaveBalance || [];
  const outstandingLoans: Array<{
    id: number;
    employeeName: string;
    department: string;
    monthlyDeduction: string;
    remainingAmount: string;
  }> = data?.outstandingLoans || [];
  const designationMix: Array<{
    designation: string;
    department: string;
    headcount: number;
    totalSalary: number;
  }> = data?.designationMix || [];
  const statusSummary: Array<{ status: string; headcount: number; totalSalary: number }> =
    data?.statusSummary || [];
  const genderMix: Array<{ gender: string; headcount: number }> = data?.genderMix || [];
  const paymentSplit: Array<{
    channel: string;
    bankName: string;
    headcount: number;
    totalSalary: number;
  }> = data?.paymentSplit || [];
  const bankDirectory: Array<Record<string, string | number>> = data?.bankDirectory || [];
  const probationDue: Array<{
    code: string;
    fullName: string;
    department: string;
    designation: string;
    dateOfJoining: string;
    probeEndDate: string;
    daysLeft: number;
    status: string;
  }> = data?.probationDue || [];
  const serviceLength: Array<{
    code: string;
    fullName: string;
    department: string;
    designation: string;
    dateOfJoining: string;
    years: number;
    band: string;
  }> = data?.serviceLength || [];
  const advancesSummary: Array<{ status: string; count: number; amount: number }> =
    data?.advancesSummary || [];
  const leavesToday: Array<{
    employeeName: string;
    code: string;
    department: string;
    leaveType: string;
    fromDate: string;
    toDate: string;
    days: number;
    reason: string;
  }> = data?.leavesToday || [];
  const totals = data?.totals || {};

  const stampedMeta = [
    { label: "Society", value: "Shauoor Welfare Society" },
    { label: "Report date", value: new Date().toLocaleDateString() },
    { label: "Active staff", value: String(totals.active ?? 0) },
    { label: "Monthly payroll", value: `PKR ${money(totals.payroll)}` },
  ];

  if (isLoading) {
    return (
      <ErpShell title="HRM Reports" subtitle="Loading HR analytics...">
        <div className="p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading HRM reports...
        </div>
      </ErpShell>
    );
  }

  const tabs = [
    { key: "headcount" as const, label: "Headcount & Structure", icon: Users },
    { key: "attendance" as const, label: "Attendance & Leave", icon: Clock },
    { key: "payments" as const, label: "Payroll & Payments", icon: Wallet },
    { key: "staff" as const, label: "Staff & Bank Data", icon: Landmark },
  ];

  return (
    <ErpShell
      title="HRM Reports"
      subtitle="Print-ready workforce analytics — headcount, attendance, leave, advances, payroll payment split and bank data"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {[
            { label: "Total employees", value: String(totals.employees ?? 0) },
            { label: "Active staff", value: String(totals.active ?? 0) },
            { label: "Monthly payroll", value: `PKR ${money(totals.payroll)}` },
            { label: "Cash-paid staff", value: String(totals.cashStaff ?? 0) },
            { label: "Bank-paid staff", value: String(totals.bankStaff ?? 0) },
            { label: "Loan outstanding", value: `PKR ${money(totals.loanOutstanding)}` },
          ].map((card) => (
            <div key={card.label} className="bg-white rounded-2xl border border-slate-200 px-4 py-3">
              <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                {card.label}
              </div>
              <div className="text-base font-bold text-slate-900 font-mono">{card.value}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                  active
                    ? "bg-emerald-800 text-white border-emerald-800"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === "headcount" && (
          <div className="grid xl:grid-cols-2 gap-5">
            <ReportCard
              title="Payroll by Department"
              subtitle="Active headcount and monthly salary commitment per department"
              request={{
                title: "Payroll By Department",
                subtitle: "Active staff monthly salary commitment",
                meta: stampedMeta,
                columns: [
                  { key: "department", label: "Department" },
                  { key: "headcount", label: "Staff count", align: "right" },
                  { key: "totalSalary", label: "Monthly salary (PKR)", align: "right" },
                  { key: "average", label: "Average (PKR)", align: "right" },
                ],
                rows: payrollByDept.map((d) => ({
                  department: d.department,
                  headcount: d.headcount,
                  totalSalary: money(d.totalSalary),
                  average: money(d.headcount ? d.totalSalary / d.headcount : 0),
                })),
                totals: {
                  department: "TOTAL",
                  headcount: payrollByDept.reduce((s, d) => s + d.headcount, 0),
                  totalSalary: money(payrollByDept.reduce((s, d) => s + d.totalSalary, 0)),
                },
                footerNote: "Source: employee master (resigned & terminated staff excluded).",
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Department</Th>
                    <Th right>Headcount</Th>
                    <Th right>Monthly Salary (PKR)</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payrollByDept.map((d) => (
                    <tr key={d.department}>
                      <td className="px-3 py-2 font-semibold">{d.department}</td>
                      <td className="px-3 py-2 text-right">{d.headcount}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-emerald-900">
                        {formatNum(d.totalSalary)}
                      </td>
                    </tr>
                  ))}
                  {payrollByDept.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-slate-500">No records</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </ReportCard>

            <ReportCard
              title="Designation Mix"
              subtitle="Headcount & salary by designation within department"
              request={{
                title: "Designation Mix Report",
                meta: stampedMeta,
                columns: [
                  { key: "designation", label: "Designation" },
                  { key: "department", label: "Department" },
                  { key: "headcount", label: "Staff", align: "right" },
                  { key: "totalSalary", label: "Monthly salary (PKR)", align: "right" },
                ],
                rows: designationMix.map((d) => ({
                  designation: d.designation,
                  department: d.department,
                  headcount: d.headcount,
                  totalSalary: money(d.totalSalary),
                })),
                totals: {
                  designation: "TOTAL",
                  department: "",
                  headcount: designationMix.reduce((s, d) => s + d.headcount, 0),
                  totalSalary: money(designationMix.reduce((s, d) => s + d.totalSalary, 0)),
                },
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Designation</Th>
                    <Th>Department</Th>
                    <Th right>Staff</Th>
                    <Th right>Salary</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {designationMix.map((d) => (
                    <tr key={`${d.designation}-${d.department}`}>
                      <td className="px-3 py-2 font-semibold">{d.designation}</td>
                      <td className="px-3 py-2 text-slate-600">{d.department}</td>
                      <td className="px-3 py-2 text-right">{d.headcount}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNum(d.totalSalary)}</td>
                    </tr>
                  ))}
                  {designationMix.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-500">No records</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </ReportCard>

            <ReportCard
              title="Employment Status Summary"
              subtitle="Probation, confirmed, resigned and terminated staff"
              request={{
                title: "Employment Status Summary",
                meta: stampedMeta,
                columns: [
                  { key: "status", label: "Status" },
                  { key: "headcount", label: "Employees", align: "right" },
                  { key: "totalSalary", label: "Monthly salary (PKR)", align: "right" },
                ],
                rows: statusSummary.map((s) => ({
                  status: s.status,
                  headcount: s.headcount,
                  totalSalary: money(s.totalSalary),
                })),
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Status</Th>
                    <Th right>Employees</Th>
                    <Th right>Monthly salary</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statusSummary.map((s) => (
                    <tr key={s.status}>
                      <td className="px-3 py-2 font-semibold">{s.status}</td>
                      <td className="px-3 py-2 text-right">{s.headcount}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNum(s.totalSalary)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ReportCard>

            <ReportCard
              title="Gender Mix"
              subtitle="Diversity snapshot of active staff"
              request={{
                title: "Gender Mix Report",
                meta: stampedMeta,
                columns: [
                  { key: "gender", label: "Gender" },
                  { key: "headcount", label: "Staff", align: "right" },
                  { key: "share", label: "Share", align: "right" },
                ],
                rows: genderMix.map((g) => ({
                  gender: g.gender,
                  headcount: g.headcount,
                  share: `${(
                    (g.headcount /
                      Math.max(
                        1,
                        genderMix.reduce((sum, row) => sum + row.headcount, 0)
                      )) *
                    100
                  ).toFixed(1)}%`,
                })),
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Gender</Th>
                    <Th right>Staff</Th>
                    <Th right>Share</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {genderMix.map((g) => (
                    <tr key={g.gender}>
                      <td className="px-3 py-2 font-semibold">{g.gender}</td>
                      <td className="px-3 py-2 text-right">{g.headcount}</td>
                      <td className="px-3 py-2 text-right font-mono">
                        {(
                          (g.headcount /
                            Math.max(1, genderMix.reduce((sum, row) => sum + row.headcount, 0))) *
                          100
                        ).toFixed(1)}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ReportCard>
          </div>
        )}

        {tab === "attendance" && (
          <div className="space-y-5">
            <ReportCard
              title="Attendance Summary"
              subtitle="Present, late, absent, half-day and remote counts with late minutes"
              request={{
                title: "Attendance Summary Report",
                meta: stampedMeta,
                orientation: "landscape",
                columns: [
                  { key: "code", label: "Code" },
                  { key: "fullName", label: "Employee" },
                  { key: "department", label: "Department" },
                  { key: "present", label: "Present", align: "right" },
                  { key: "late", label: "Late", align: "right" },
                  { key: "absent", label: "Absent", align: "right" },
                  { key: "halfDay", label: "Half day", align: "right" },
                  { key: "remote", label: "Remote", align: "right" },
                  { key: "lateMinutes", label: "Late minutes", align: "right" },
                  { key: "totalLogs", label: "Total logs", align: "right" },
                ],
                rows: attendanceSummary.map((a) => ({
                  code: a.code,
                  fullName: a.fullName,
                  department: a.department,
                  present: a.present,
                  late: a.late,
                  absent: a.absent,
                  halfDay: a.halfDay,
                  remote: a.remote,
                  lateMinutes: a.lateMinutes,
                  totalLogs: a.totalLogs,
                })),
                totals: {
                  code: "",
                  fullName: "TOTAL",
                  department: "",
                  present: attendanceSummary.reduce((s, a) => s + a.present, 0),
                  late: attendanceSummary.reduce((s, a) => s + a.late, 0),
                  absent: attendanceSummary.reduce((s, a) => s + a.absent, 0),
                  halfDay: attendanceSummary.reduce((s, a) => s + a.halfDay, 0),
                  remote: attendanceSummary.reduce((s, a) => s + a.remote, 0),
                  lateMinutes: attendanceSummary.reduce((s, a) => s + a.lateMinutes, 0),
                  totalLogs: attendanceSummary.reduce((s, a) => s + a.totalLogs, 0),
                },
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Employee</Th>
                    <Th>Department</Th>
                    <Th right>Present</Th>
                    <Th right>Late</Th>
                    <Th right>Absent</Th>
                    <Th right>Half day</Th>
                    <Th right>Remote</Th>
                    <Th right>Late min</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendanceSummary.map((a) => (
                    <tr key={a.code}>
                      <td className="px-3 py-2 font-semibold">{a.fullName}</td>
                      <td className="px-3 py-2 text-slate-600">{a.department}</td>
                      <td className="px-3 py-2 text-right">{a.present}</td>
                      <td className="px-3 py-2 text-right text-amber-700">{a.late}</td>
                      <td className="px-3 py-2 text-right text-rose-700">{a.absent}</td>
                      <td className="px-3 py-2 text-right">{a.halfDay}</td>
                      <td className="px-3 py-2 text-right text-emerald-700">{a.remote}</td>
                      <td className="px-3 py-2 text-right font-mono">{a.lateMinutes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ReportCard>

            <div className="grid xl:grid-cols-2 gap-5">
              <ReportCard
                title="Leave Balance Summary"
                subtitle="Annual entitlement, days taken & remaining"
                request={{
                  title: "Leave Balance Summary",
                  meta: stampedMeta,
                  columns: [
                    { key: "code", label: "Code" },
                    { key: "fullName", label: "Employee" },
                    { key: "entitlement", label: "Entitlement", align: "right" },
                    { key: "taken", label: "Taken", align: "right" },
                    { key: "remaining", label: "Remaining", align: "right" },
                  ],
                  rows: leaveBalance.map((l) => ({
                    code: l.code,
                    fullName: l.fullName,
                    entitlement: l.annualEntitlement,
                    taken: l.takenDays,
                    remaining: l.remainingDays,
                  })),
                }}
              >
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <Th>Employee</Th>
                      <Th right>Entitlement</Th>
                      <Th right>Taken</Th>
                      <Th right>Remaining</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaveBalance.map((l) => (
                      <tr key={l.code}>
                        <td className="px-3 py-2 font-semibold">{l.fullName}</td>
                        <td className="px-3 py-2 text-right">{l.annualEntitlement}</td>
                        <td className="px-3 py-2 text-right">{l.takenDays}</td>
                        <td className="px-3 py-2 text-right font-bold text-emerald-800">
                          {l.remainingDays}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ReportCard>

              <ReportCard
                title="Staff On Leave Today"
                subtitle="Approved leaves covering today's date"
                request={{
                  title: "Staff On Leave Today",
                  subtitle: new Date().toLocaleDateString(),
                  meta: stampedMeta,
                  columns: [
                    { key: "code", label: "Code" },
                    { key: "employeeName", label: "Employee" },
                    { key: "department", label: "Department" },
                    { key: "leaveType", label: "Leave type" },
                    { key: "fromDate", label: "From" },
                    { key: "toDate", label: "To" },
                    { key: "days", label: "Days", align: "right" },
                  ],
                  rows: leavesToday.map((l) => ({
                    code: l.code,
                    employeeName: l.employeeName,
                    department: l.department,
                    leaveType: l.leaveType,
                    fromDate: l.fromDate,
                    toDate: l.toDate,
                    days: l.days,
                  })),
                  footerNote: "Approved leave requests whose date range includes today.",
                }}
              >
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <Th>Employee</Th>
                      <Th>Type</Th>
                      <Th>From</Th>
                      <Th>To</Th>
                      <Th right>Days</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leavesToday.map((l) => (
                      <tr key={`${l.code}-${l.fromDate}`}>
                        <td className="px-3 py-2 font-semibold">{l.employeeName}</td>
                        <td className="px-3 py-2">{l.leaveType}</td>
                        <td className="px-3 py-2 font-mono">{l.fromDate}</td>
                        <td className="px-3 py-2 font-mono">{l.toDate}</td>
                        <td className="px-3 py-2 text-right">{l.days}</td>
                      </tr>
                    ))}
                    {leavesToday.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          Nobody is on approved leave today.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ReportCard>
            </div>
          </div>
        )}

        {tab === "payments" && (
          <div className="space-y-5">
            <ReportCard
              title="Salary Payment Split (Cash vs Bank)"
              subtitle="Employee master payment mode, bank-wise headcount & salary commitment"
              request={{
                title: "Salary Payment Split Report",
                meta: stampedMeta,
                columns: [
                  { key: "channel", label: "Channel" },
                  { key: "bankName", label: "Bank" },
                  { key: "headcount", label: "Staff", align: "right" },
                  { key: "totalSalary", label: "Monthly salary (PKR)", align: "right" },
                ],
                rows: paymentSplit.map((p) => ({
                  channel: p.channel,
                  bankName: p.bankName || "—",
                  headcount: p.headcount,
                  totalSalary: money(p.totalSalary),
                })),
                totals: {
                  channel: "TOTAL",
                  bankName: "",
                  headcount: paymentSplit.reduce((s, p) => s + p.headcount, 0),
                  totalSalary: money(paymentSplit.reduce((s, p) => s + p.totalSalary, 0)),
                },
                footerNote:
                  "Payment mode is maintained on each employee profile and can be overridden in the monthly payroll.",
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Channel</Th>
                    <Th>Bank</Th>
                    <Th right>Staff</Th>
                    <Th right>Monthly salary</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paymentSplit.map((p) => (
                    <tr key={`${p.channel}-${p.bankName}`}>
                      <td className="px-3 py-2 font-semibold">{p.channel}</td>
                      <td className="px-3 py-2">{p.bankName || "—"}</td>
                      <td className="px-3 py-2 text-right">{p.headcount}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNum(p.totalSalary)}</td>
                    </tr>
                  ))}
                  {paymentSplit.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-500">No records</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </ReportCard>

            <div className="grid xl:grid-cols-2 gap-5">
              <ReportCard
                title="Staff Advances by Status"
                subtitle="Pending, approved, rejected & settled advances"
                request={{
                  title: "Staff Advances Summary",
                  meta: stampedMeta,
                  columns: [
                    { key: "status", label: "Status" },
                    { key: "count", label: "Requests", align: "right" },
                    { key: "amount", label: "Amount (PKR)", align: "right" },
                  ],
                  rows: advancesSummary.map((a) => ({
                    status: a.status,
                    count: a.count,
                    amount: money(a.amount),
                  })),
                  totals: {
                    status: "TOTAL",
                    count: advancesSummary.reduce((s, a) => s + a.count, 0),
                    amount: money(advancesSummary.reduce((s, a) => s + a.amount, 0)),
                  },
                }}
              >
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <Th>Status</Th>
                      <Th right>Requests</Th>
                      <Th right>Amount</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {advancesSummary.map((a) => (
                      <tr key={a.status}>
                        <td className="px-3 py-2 font-semibold">{a.status}</td>
                        <td className="px-3 py-2 text-right">{a.count}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(a.amount)}</td>
                      </tr>
                    ))}
                    {advancesSummary.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-6 text-center text-slate-500">No records</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ReportCard>

              <ReportCard
                title="Outstanding Staff Loans"
                subtitle="Active loans with monthly recovery & balance"
                request={{
                  title: "Outstanding Staff Loans",
                  meta: stampedMeta,
                  columns: [
                    { key: "employeeName", label: "Employee" },
                    { key: "department", label: "Department" },
                    { key: "monthlyDeduction", label: "Monthly deduction", align: "right" },
                    { key: "remainingAmount", label: "Remaining", align: "right" },
                  ],
                  rows: outstandingLoans.map((l) => ({
                    employeeName: l.employeeName,
                    department: l.department,
                    monthlyDeduction: money(l.monthlyDeduction),
                    remainingAmount: money(l.remainingAmount),
                  })),
                  totals: {
                    employeeName: "TOTAL",
                    department: "",
                    monthlyDeduction: money(
                      outstandingLoans.reduce((s, l) => s + Number(l.monthlyDeduction), 0)
                    ),
                    remainingAmount: money(
                      outstandingLoans.reduce((s, l) => s + Number(l.remainingAmount), 0)
                    ),
                  },
                }}
              >
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <Th>Employee</Th>
                      <Th right>Monthly Ded</Th>
                      <Th right>Remaining</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {outstandingLoans.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 font-semibold">{l.employeeName}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatNum(l.monthlyDeduction)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-amber-800">
                          {formatNum(l.remainingAmount)}
                        </td>
                      </tr>
                    ))}
                    {outstandingLoans.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                          No active staff loans.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ReportCard>
            </div>
          </div>
        )}

        {tab === "staff" && (
          <div className="space-y-5">
            <ReportCard
              title="Salary Bank Account Directory"
              subtitle="Bank name, branch, account title & IBAN for every active employee"
              request={{
                title: "Salary Bank Account Directory",
                meta: stampedMeta,
                orientation: "landscape",
                columns: [
                  { key: "code", label: "Code" },
                  { key: "fullName", label: "Employee" },
                  { key: "designation", label: "Designation" },
                  { key: "department", label: "Department" },
                  { key: "paymentMode", label: "Mode" },
                  { key: "bankName", label: "Bank" },
                  { key: "bankBranch", label: "Branch" },
                  { key: "bankAccountTitle", label: "Account title" },
                  { key: "bankAccountNo", label: "Account / IBAN" },
                  { key: "salary", label: "Salary", align: "right" },
                ],
                rows: bankDirectory.map((e) => ({
                  code: String(e.code ?? ""),
                  fullName: String(e.fullName ?? ""),
                  designation: String(e.designation ?? ""),
                  department: String(e.department ?? ""),
                  paymentMode: String(e.paymentMode ?? ""),
                  bankName: String(e.bankName || "—"),
                  bankBranch: String(e.bankBranch || "—"),
                  bankAccountTitle: String(e.bankAccountTitle || e.fullName || ""),
                  bankAccountNo: String(e.bankAccountNo || "—"),
                  salary: money(e.salary),
                })),
                footerNote:
                  "Maintain these details on the employee profile (Salary Payment Details section).",
              }}
            >
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <Th>Employee</Th>
                    <Th>Department</Th>
                    <Th>Mode</Th>
                    <Th>Bank</Th>
                    <Th>Account / IBAN</Th>
                    <Th right>Salary</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bankDirectory.map((e) => (
                    <tr key={String(e.code)}>
                      <td className="px-3 py-2 font-semibold">{String(e.fullName)}</td>
                      <td className="px-3 py-2 text-slate-600">{String(e.department)}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            e.paymentMode === "Bank"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {String(e.paymentMode)}
                        </span>
                      </td>
                      <td className="px-3 py-2">{String(e.bankName || "—")}</td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {String(e.bankAccountNo || "—")}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{money(e.salary)}</td>
                    </tr>
                  ))}
                  {bankDirectory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-500">No records</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </ReportCard>

            <div className="grid xl:grid-cols-2 gap-5">
              <ReportCard
                title="Probation / Confirmation Due"
                subtitle="Joining dates whose probation completes within ±30-60 days"
                request={{
                  title: "Probation & Confirmation Due Report",
                  meta: stampedMeta,
                  columns: [
                    { key: "code", label: "Code" },
                    { key: "fullName", label: "Employee" },
                    { key: "department", label: "Department" },
                    { key: "dateOfJoining", label: "Joined" },
                    { key: "probeEndDate", label: "Probation ends" },
                    { key: "daysLeft", label: "Days left", align: "right" },
                  ],
                  rows: probationDue.map((p) => ({
                    code: p.code,
                    fullName: p.fullName,
                    department: p.department,
                    dateOfJoining: p.dateOfJoining,
                    probeEndDate: p.probeEndDate,
                    daysLeft: p.daysLeft,
                  })),
                  footerNote: "Negative day counts are already overdue for confirmation review.",
                }}
              >
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <Th>Employee</Th>
                      <Th>Joined</Th>
                      <Th>Probation ends</Th>
                      <Th right>Days</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {probationDue.map((p) => (
                      <tr key={p.code}>
                        <td className="px-3 py-2 font-semibold">{p.fullName}</td>
                        <td className="px-3 py-2 font-mono">{p.dateOfJoining}</td>
                        <td className="px-3 py-2 font-mono">{p.probeEndDate}</td>
                        <td
                          className={`px-3 py-2 text-right font-mono ${
                            p.daysLeft < 0 ? "text-rose-700 font-bold" : ""
                          }`}
                        >
                          {p.daysLeft}
                        </td>
                      </tr>
                    ))}
                    {probationDue.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                          No probation reviews due.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ReportCard>

              <ReportCard
                title="Service Length & Retention"
                subtitle="Years of service, longest serving staff first"
                request={{
                  title: "Service Length Report",
                  meta: stampedMeta,
                  columns: [
                    { key: "code", label: "Code" },
                    { key: "fullName", label: "Employee" },
                    { key: "designation", label: "Designation" },
                    { key: "dateOfJoining", label: "Joined" },
                    { key: "years", label: "Years", align: "right" },
                    { key: "band", label: "Band" },
                  ],
                  rows: serviceLength.map((s) => ({
                    code: s.code,
                    fullName: s.fullName,
                    designation: s.designation,
                    dateOfJoining: s.dateOfJoining,
                    years: s.years,
                    band: s.band,
                  })),
                  footerNote: "Useful for increment planning and long-service recognition.",
                }}
              >
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <Th>Employee</Th>
                      <Th>Joined</Th>
                      <Th right>Years</Th>
                      <Th>Band</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {serviceLength.map((s) => (
                      <tr key={s.code}>
                        <td className="px-3 py-2 font-semibold">{s.fullName}</td>
                        <td className="px-3 py-2 font-mono">{s.dateOfJoining}</td>
                        <td className="px-3 py-2 text-right font-mono">{s.years}</td>
                        <td className="px-3 py-2">{s.band}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ReportCard>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <BarChart3 className="w-3.5 h-3.5" />
              Every report on this page prints independently on A4 or A5, with society header and
              signature blocks.
            </div>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
