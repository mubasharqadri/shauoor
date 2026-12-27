"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import { EMPLOYEE_STATUSES, GENDERS } from "@/lib/options";
import { formatPKR } from "@/lib/exports";

const config: CrudPageConfig = {
  title: "Employees",
  subtitle: "HR profiles with NADRA CNIC verification, per-employee timings, qualifications, family & salary history",
  module: "employees",
  tableKey: "employees",
  apiUrl: "/api/hrm/employees",
  defaultValues: {
    probationMonths: 3,
    timeIn: "09:00",
    timeOut: "17:00",
    status: "Probation",
    gender: "Male",
    paymentMode: "cash",
    dateOfJoining: new Date().toISOString().slice(0, 10),
  },
  filterOptions: [{ key: "status", label: "Status", options: EMPLOYEE_STATUSES }],
  importSample: {
    code: "EMP-099",
    fullName: "Usman Ali",
    designation: "Field Officer",
    department: "Field Operations",
    dateOfJoining: "2026-01-15",
    salary: "65000",
    paymentMode: "bank",
    bankName: "Meezan Bank",
    bankAccountNo: "PK36MEZN0000110000000001",
    status: "Active",
  },
  columns: [
    { key: "code", label: "Code" },
    { key: "fullName", label: "Full Name" },
    { key: "designation", label: "Designation" },
    { key: "department", label: "Department" },
    { key: "cnic", label: "CNIC" },
    {
      key: "nadraVerified",
      label: "NADRA",
      render: (v) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            v ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
          }`}
        >
          {v ? "Verified" : "Unverified"}
        </span>
      ),
    },
    { key: "timeIn", label: "Shift", render: (_v, r) => `${r.timeIn}–${r.timeOut}` },
    { key: "salary", label: "Salary", render: (v) => formatPKR(Number(v || 0)) },
    {
      key: "paymentMode",
      label: "Payment",
      render: (v, r) =>
        v === "bank" ? `Bank · ${String(r.bankName || "—")}` : "Cash",
    },
    { key: "status", label: "Status" },
  ],
  sections: [
    {
      title: "Employment & Office Schedule",
      fields: [
        { key: "code", label: "Employee Code", type: "text", required: true, placeholder: "EMP-006" },
        { key: "fullName", label: "Full Name", type: "text", required: true },
        { key: "surname", label: "Surname", type: "text" },
        { key: "designation", label: "Designation", type: "text", required: true },
        { key: "previousDesignation", label: "Previous Designation", type: "text" },
        { key: "department", label: "Department", type: "text", required: true },
        { key: "transferredFrom", label: "Transferred From", type: "text" },
        { key: "dateOfJoining", label: "Date of Joining", type: "date", required: true },
        { key: "probationMonths", label: "Probation Period (Months)", type: "number" },
        { key: "status", label: "Status", type: "select", options: EMPLOYEE_STATUSES },
        { key: "timeIn", label: "Office Time In (HH:MM)", type: "text", placeholder: "09:00" },
        { key: "timeOut", label: "Office Time Out (HH:MM)", type: "text", placeholder: "17:00" },
        { key: "salary", label: "Monthly Basic Salary (PKR)", type: "number", required: true },
        { key: "commissionHonor", label: "Allowances / Honorarium", type: "number" },
        { key: "resignDate", label: "Resign Date", type: "date" },
        { key: "resignReason", label: "Resign Reason", type: "text" },
        { key: "rejoinDate", label: "Rejoin Date", type: "date" },
        { key: "rejoinReason", label: "Rejoin Reason", type: "text" },
        {
          key: "resignHistory",
          label: "Resign / Rejoin History",
          type: "jsonList",
          colSpan: 2,
          subFields: [
            { key: "date", label: "Date" },
            { key: "type", label: "Resign/Rejoin" },
            { key: "reason", label: "Reason" },
            { key: "probation", label: "Probation on Rejoin" },
          ],
        },
      ],
    },
    {
      title: "Salary Payment Details (Payroll Mode)",
      fields: [
        {
          key: "paymentMode",
          label: "Salary Payment Mode",
          type: "select",
          options: [
            { value: "cash", label: "Cash" },
            { value: "bank", label: "Bank Transfer" },
          ],
        },
        { key: "bankName", label: "Bank Name", type: "text", placeholder: "Meezan Bank" },
        { key: "bankBranch", label: "Bank Branch", type: "text" },
        { key: "bankAccountTitle", label: "Account Title", type: "text" },
        { key: "bankAccountNo", label: "Account / IBAN Number", type: "text" },
      ],
    },
    {
      title: "Personal & NADRA Verification",
      fields: [
        { key: "cnic", label: "CNIC (Try 35202-1234567-1)", type: "cnicNadra" },
        { key: "nadraVerified", label: "NADRA Verified", type: "checkbox" },
        { key: "fatherHusbandGuardian", label: "Father / Husband / Guardian", type: "text" },
        { key: "dob", label: "Date of Birth", type: "date" },
        { key: "gender", label: "Gender", type: "select", options: GENDERS },
        { key: "phone", label: "Phone", type: "text" },
        { key: "email", label: "Email", type: "email" },
        { key: "photoUrl", label: "Employee Photo", type: "photo" },
        { key: "currentAddress", label: "Current Address", type: "textarea" },
        { key: "permanentAddress", label: "Permanent Address", type: "textarea" },
      ],
    },
    {
      title: "Qualifications, Experience, Family & Salary History",
      fields: [
        {
          key: "qualifications",
          label: "Qualifications",
          type: "jsonList",
          colSpan: 2,
          subFields: [
            { key: "title", label: "Degree / Title" },
            { key: "year", label: "Year" },
            { key: "gpa", label: "GPA / Marks" },
            { key: "position", label: "Position / Medals" },
          ],
        },
        {
          key: "experience",
          label: "Work Experience",
          type: "jsonList",
          colSpan: 2,
          subFields: [
            { key: "company", label: "Organization" },
            { key: "period", label: "Period" },
            { key: "responsibilities", label: "Responsibilities" },
            { key: "achievements", label: "Achievements" },
            { key: "facilities", label: "Transport / Petrol / Home" },
          ],
        },
        {
          key: "family",
          label: "Family (Children / Siblings / Parents)",
          type: "jsonList",
          colSpan: 2,
          subFields: [
            { key: "name", label: "Name" },
            { key: "relation", label: "Relation" },
            { key: "dobOrSchool", label: "DOB / School" },
            { key: "occupation", label: "Occupation" },
          ],
        },
        {
          key: "salaryHistory",
          label: "Salary History",
          type: "jsonList",
          colSpan: 2,
          subFields: [
            { key: "date", label: "Date" },
            { key: "type", label: "Increment/Decrement/Appraisal" },
            { key: "amount", label: "Amount (PKR)" },
            { key: "note", label: "Note" },
          ],
        },
      ],
    },
  ],
};

export default function EmployeesPage() {
  return <CrudPage config={config} />;
}
