"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";

const config: CrudPageConfig = {
  title: "Case Coordinators",
  subtitle:
    "Field officers who own beneficiary cases — used as the searchable Case Coordinator dropdown on Donees",
  module: "case_coordinators",
  tableKey: "caseCoordinators",
  apiUrl: "/api/donations/case-coordinators",
  defaultValues: { active: true },
  importSample: {
    name: "Ayesha Khan",
    code: "CC-001",
    designation: "Field Coordinator",
    mobile: "0300-1234567",
    email: "ayesha.khan@shauoor.org",
    active: "true",
  },
  columns: [
    { key: "code", label: "Code" },
    { key: "name", label: "Coordinator Name" },
    { key: "designation", label: "Designation" },
    { key: "mobile", label: "Mobile" },
    { key: "phone", label: "Phone" },
    { key: "cityName", label: "City" },
    {
      key: "active",
      label: "Active",
      render: (v) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            v ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
          }`}
        >
          {v ? "Active" : "Inactive"}
        </span>
      ),
    },
  ],
  sections: [
    {
      title: "Coordinator Profile",
      fields: [
        { key: "name", label: "Full Name", type: "text", required: true },
        { key: "code", label: "Coordinator Code", type: "text", placeholder: "e.g. CC-001" },
        { key: "designation", label: "Designation", type: "text" },
        { key: "cnic", label: "CNIC", type: "text" },
        { key: "cityId", label: "City", type: "lookup", lookupEntity: "cities", lookupLabelKey: "cityName" },
        { key: "active", label: "Active", type: "checkbox" },
      ],
    },
    {
      title: "Contact",
      fields: [
        { key: "mobile", label: "Mobile No", type: "text" },
        { key: "phone", label: "Phone", type: "text" },
        { key: "email", label: "Email", type: "email" },
        { key: "address", label: "Address", type: "textarea", colSpan: 2 },
      ],
    },
    {
      title: "Remarks",
      fields: [{ key: "remarks", label: "Remarks", type: "textarea", colSpan: 2 }],
    },
  ],
};

export default function CaseCoordinatorsPage() {
  return <CrudPage config={config} />;
}
