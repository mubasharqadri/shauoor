"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import { VENDOR_TYPES } from "@/lib/options";
import { formatNum } from "@/lib/exports";

const config: CrudPageConfig = {
  title: "Vendors",
  subtitle: "Suppliers, contractors & service providers reconciled against Vendor Payable Control (2200)",
  module: "vendors",
  tableKey: "vendors",
  apiUrl: "/api/vendors",
  defaultValues: { vendorType: "Supplier", openingBalance: "0", active: true },
  filterOptions: [{ key: "vendorType", label: "Type", options: VENDOR_TYPES }],
  columns: [
    { key: "name", label: "Vendor Name" },
    { key: "vendorType", label: "Type" },
    { key: "ntn", label: "NTN" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "openingBalance", label: "Opening Bal", render: (v) => formatNum(Number(v || 0)) },
  ],
  sections: [
    {
      title: "Vendor Profile",
      fields: [
        { key: "name", label: "Vendor Name", type: "text", required: true },
        { key: "vendorType", label: "Vendor Type", type: "select", options: VENDOR_TYPES },
        { key: "cnic", label: "CNIC", type: "text" },
        { key: "ntn", label: "NTN", type: "text" },
        { key: "phone", label: "Phone", type: "text" },
        { key: "email", label: "Email", type: "email" },
        { key: "openingBalance", label: "Opening Balance (PKR)", type: "number" },
        { key: "active", label: "Active", type: "checkbox" },
        { key: "address", label: "Address", type: "textarea", colSpan: 2 },
      ],
    },
  ],
};

export default function VendorsPage() {
  return <CrudPage config={config} />;
}
