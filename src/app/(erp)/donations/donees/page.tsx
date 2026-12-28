"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import {
  DONEE_TYPES,
  DONEE_CATEGORIES,
  PROBLEM_TYPES,
  DONEE_STATUSES,
  GENDERS,
  RELIGIONS,
  NATIONALITIES,
  QUALIFICATIONS,
  OCCUPATIONS,
  HOME_STATUSES,
  WORK_ABILITIES,
} from "@/lib/options";

const config: CrudPageConfig = {
  title: "Donees & Beneficiaries",
  subtitle: "Case management with family survey, bank info, cascading locations & registration form print",
  module: "donees",
  tableKey: "donees",
  apiUrl: "/api/donations/donees",
  personPrintKind: "Donee",
  membershipSuggestUrl: "/api/donations/donees/next-membership",
  defaultValues: {
    doneeType: "Family",
    category: "Widow",
    problemType: "Poverty",
    status: "Active",
    gender: "Female",
    religion: "Islam",
    nationality: "Pakistani",
    homeStatus: "Rented",
    workAbility: "Partial",
  },
  filterOptions: [
    { key: "category", label: "Category", options: DONEE_CATEGORIES },
    { key: "status", label: "Status", options: DONEE_STATUSES },
    { key: "problemType", label: "Problem", options: PROBLEM_TYPES },
  ],
  importSample: {
    name: "Fatima Bibi",
    doneeType: "Family",
    category: "Widow",
    problemType: "Widow Support",
    status: "Active",
    phone: "0300-7766554",
    mobile: "0300-7766554",
    membershipDate: "2026-01-15",
    caseCoordinator: "Ayesha Khan",
    remarks: "Widow with three school-going children",
  },
  columns: [
    { key: "membershipNo", label: "Case / Reg No" },
    { key: "name", label: "Donee Name" },
    { key: "doneeType", label: "Type" },
    { key: "category", label: "Category" },
    { key: "problemType", label: "Problem" },
    {
      key: "status",
      label: "Status",
      render: (v) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            v === "Active"
              ? "bg-emerald-100 text-emerald-800"
              : v === "Graduated"
              ? "bg-amber-100 text-amber-800"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {String(v)}
        </span>
      ),
    },
    { key: "phone", label: "Phone" },
    { key: "mobile", label: "Mobile" },
    { key: "caseCoordinator", label: "Case Coordinator" },
    { key: "familyMembers", label: "Family Size" },
  ],
  sections: [
    {
      title: "Identity",
      fields: [
        { key: "name", label: "Full Name", type: "text", required: true },
        { key: "doneeType", label: "Donee Type", type: "select", options: DONEE_TYPES, required: true },
        { key: "category", label: "Category", type: "select", options: DONEE_CATEGORIES, required: true },
        { key: "problemType", label: "Problem Type", type: "select", options: PROBLEM_TYPES, required: true },
        { key: "status", label: "Case Status", type: "select", options: DONEE_STATUSES },
        { key: "pictureUrl", label: "Beneficiary Photo", type: "photo" },
        { key: "cnic", label: "CNIC", type: "text" },
        { key: "guardianName", label: "Father / Husband / Guardian", type: "text" },
        { key: "gender", label: "Gender", type: "select", options: GENDERS },
        { key: "dob", label: "Date of Birth", type: "date" },
        { key: "religion", label: "Religion", type: "select", options: RELIGIONS },
        { key: "nationality", label: "Nationality", type: "select", options: NATIONALITIES },
        { key: "qualification", label: "Qualification", type: "select", options: QUALIFICATIONS },
        { key: "occupation", label: "Occupation", type: "select", options: OCCUPATIONS },
      ],
    },
    {
      title: "Contact & Cascading Location",
      fields: [
        { key: "contactPerson", label: "Contact Person", type: "text" },
        { key: "phone", label: "Phone", type: "text" },
        { key: "mobile", label: "Mobile No", type: "text" },
        { key: "email", label: "Email", type: "email" },
        { key: "countryId", label: "Country", type: "country" },
        { key: "provinceId", label: "Province", type: "province" },
        { key: "districtId", label: "District", type: "district" },
        { key: "cityId", label: "City", type: "city" },
        { key: "areaId", label: "Area", type: "area" },
        { key: "address", label: "Street Address", type: "textarea", colSpan: 2 },
        { key: "stn", label: "STN", type: "text" },
        { key: "ntn", label: "NTN", type: "text" },
      ],
    },
    {
      title: "Registration",
      fields: [
        { key: "membershipNo", label: "Membership No", type: "membership" },
        { key: "membershipDate", label: "Membership Date", type: "date" },
        { key: "registeredNo", label: "Registered Case No", type: "text" },
      ],
    },
    {
      title: "Family Survey",
      fields: [
        { key: "homeStatus", label: "Home Status", type: "select", options: HOME_STATUSES },
        { key: "workAbility", label: "Work Ability", type: "select", options: WORK_ABILITIES },
        { key: "familyMembers", label: "Total Family Members", type: "number" },
        { key: "menMembers", label: "Men Members", type: "number" },
        { key: "womenMembers", label: "Women Members", type: "number" },
        { key: "boyMembers", label: "Boy Members", type: "number" },
        { key: "girlMembers", label: "Girl Members", type: "number" },
        { key: "familyIncome", label: "Family Income (PKR)", type: "number" },
        { key: "personalIncome", label: "Personal Income (PKR)", type: "number" },
      ],
    },
    {
      title: "Case & Verification",
      fields: [
        {
          key: "caseCoordinatorId",
          label: "Case Coordinator",
          type: "lookup",
          lookupEntity: "caseCoordinators",
          lookupLabelKey: "caseCoordinator",
          lookupPlaceholder: "Search case coordinators...",
        },
        { key: "introducer", label: "Introducer", type: "text" },
        { key: "introducerPhone", label: "Introducer Phone", type: "text" },
        { key: "caseHistory", label: "Case History", type: "textarea", colSpan: 2 },
      ],
    },
    {
      title: "Bank Details",
      fields: [
        { key: "accountTitle", label: "Account Title", type: "text" },
        { key: "accountNo", label: "Account Number", type: "text" },
        { key: "bankName", label: "Bank Name", type: "text" },
      ],
    },
    {
      title: "Remarks",
      fields: [{ key: "remarks", label: "Remarks", type: "textarea", colSpan: 2 }],
    },
  ],
};

export default function DoneesPage() {
  return <CrudPage config={config} />;
}
