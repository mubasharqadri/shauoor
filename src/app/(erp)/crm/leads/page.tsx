"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import { LEAD_SOURCES, LEAD_STAGES } from "@/lib/options";

export default function CrmLeadsPage() {
  const { data: campData } = useQuery<{ rows: Array<{ id: number; name: string }> }>({
    queryKey: ["campaigns-mini"],
    queryFn: async () => (await fetch("/api/crm/campaigns")).json(),
  });

  const { data: usersData } = useQuery<{ rows: Array<{ id: number; fullName: string }> }>({
    queryKey: ["users-mini"],
    queryFn: async () => (await fetch("/api/admin/users")).json(),
  });

  const config: CrudPageConfig = {
    title: "CRM Leads",
    subtitle: "Donor pipeline tracking from initial inquiry to conversion",
    module: "leads",
    tableKey: "leads",
    apiUrl: "/api/crm/leads",
    defaultValues: { source: "Website", stage: "New" },
    filterOptions: [
      { key: "stage", label: "Stage", options: LEAD_STAGES },
      { key: "source", label: "Source", options: LEAD_SOURCES },
    ],
    importSample: {
      name: "Imran Siddiqui",
      phone: "0300-4455667",
      email: "imran@mail.pk",
      source: "Referral",
      stage: "New",
    },
    columns: [
      { key: "name", label: "Lead Name" },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email" },
      { key: "source", label: "Source" },
      {
        key: "stage",
        label: "Stage",
        render: (v) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              v === "Converted"
                ? "bg-emerald-100 text-emerald-800"
                : v === "Lost"
                ? "bg-rose-100 text-rose-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {String(v)}
          </span>
        ),
      },
      { key: "notes", label: "Notes" },
    ],
    sections: [
      {
        title: "Lead Information",
        fields: [
          { key: "name", label: "Full Name", type: "text", required: true },
          { key: "phone", label: "Phone", type: "text" },
          { key: "email", label: "Email", type: "email" },
          { key: "source", label: "Lead Source", type: "select", options: LEAD_SOURCES },
          { key: "stage", label: "Pipeline Stage", type: "select", options: LEAD_STAGES },
          {
            key: "campaignId",
            label: "Linked Campaign",
            type: "select",
            options: (campData?.rows || []).map((c) => ({
              value: String(c.id),
              label: c.name,
            })),
          },
          {
            key: "assignedTo",
            label: "Assigned To",
            type: "select",
            options: (usersData?.rows || []).map((u) => ({
              value: String(u.id),
              label: u.fullName,
            })),
          },
          { key: "notes", label: "Follow-up Notes", type: "textarea", colSpan: 2 },
        ],
      },
    ],
  };

  return <CrudPage config={config} />;
}
