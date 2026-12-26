"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import { ACCOUNT_TYPES, PARTNER_CLASSES } from "@/lib/options";
import { formatNum } from "@/lib/exports";

const config: CrudPageConfig = {
  title: "Chart of Accounts",
  subtitle: "Double-entry ledger accounts with control account & partner class configuration",
  module: "accounts",
  tableKey: "accounts",
  apiUrl: "/api/accounting/accounts",
  defaultValues: { type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "" },
  filterOptions: [{ key: "type", label: "Type", options: ACCOUNT_TYPES }],
  importSample: {
    code: "5300",
    name: "Emergency Flood Relief Expense",
    type: "Expense",
    openingBalance: "0",
  },
  columns: [
    { key: "code", label: "Code" },
    { key: "name", label: "Account Name" },
    { key: "type", label: "Type" },
    { key: "openingBalance", label: "Opening Balance", render: (v) => formatNum(Number(v || 0)) },
    {
      key: "isControl",
      label: "Control Account",
      render: (v, r) =>
        v ? (
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
            Control ({String(r.partnerClass)})
          </span>
        ) : (
          "-"
        ),
    },
    {
      key: "active",
      label: "Status",
      render: (v) => (v ? "Active" : "Inactive"),
    },
  ],
  sections: [
    {
      title: "Account Definition",
      fields: [
        { key: "code", label: "Account Code", type: "text", required: true, placeholder: "5050" },
        { key: "name", label: "Account Name", type: "text", required: true },
        { key: "type", label: "Account Type", type: "select", options: ACCOUNT_TYPES, required: true },
        { key: "openingBalance", label: "Opening Balance (PKR)", type: "number" },
        { key: "isControl", label: "Control Account (Partner Subledger)", type: "checkbox" },
        {
          key: "partnerClass",
          label: "Partner Class",
          type: "select",
          options: PARTNER_CLASSES.map((p) => ({ value: p, label: p || "None" })),
        },
        { key: "active", label: "Active", type: "checkbox" },
        { key: "description", label: "Description", type: "textarea", colSpan: 2 },
      ],
    },
  ],
};

export default function AccountsPage() {
  return <CrudPage config={config} />;
}
