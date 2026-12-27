"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import { CAMPAIGN_TYPES, CAMPAIGN_STATUSES } from "@/lib/options";
import { formatPKR } from "@/lib/exports";

const config: CrudPageConfig = {
  title: "CRM Campaigns",
  subtitle: "Plan fundraising drives, track targets vs raised amounts & link to public website",
  module: "campaigns",
  tableKey: "campaigns",
  apiUrl: "/api/crm/campaigns",
  defaultValues: { type: "Event", status: "Active", featured: true },
  filterOptions: [
    { key: "type", label: "Type", options: CAMPAIGN_TYPES },
    { key: "status", label: "Status", options: CAMPAIGN_STATUSES },
  ],
  importSample: {
    name: "Winter Blanket Drive",
    type: "Social",
    status: "Planned",
    targetAmount: "500000",
  },
  columns: [
    { key: "name", label: "Campaign Name" },
    { key: "type", label: "Channel" },
    {
      key: "status",
      label: "Status",
      render: (v) => (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
          {String(v)}
        </span>
      ),
    },
    { key: "startDate", label: "Start" },
    { key: "endDate", label: "End" },
    { key: "targetAmount", label: "Target", render: (v) => formatPKR(Number(v || 0)) },
    { key: "raisedAmount", label: "Raised", render: (v) => formatPKR(Number(v || 0)) },
  ],
  sections: [
    {
      title: "Campaign Details",
      fields: [
        { key: "name", label: "Campaign Name", type: "text", required: true },
        { key: "slug", label: "URL Slug", type: "text", placeholder: "auto-generated-from-name" },
        { key: "type", label: "Campaign Type", type: "select", options: CAMPAIGN_TYPES },
        { key: "status", label: "Status", type: "select", options: CAMPAIGN_STATUSES },
        { key: "startDate", label: "Start Date", type: "date" },
        { key: "endDate", label: "End Date", type: "date" },
        { key: "targetAmount", label: "Target Amount (PKR)", type: "number" },
        { key: "raisedAmount", label: "Raised Amount (PKR)", type: "number" },
        { key: "coverImage", label: "Cover Image", type: "photo" },
        { key: "featured", label: "Feature on Public Website", type: "checkbox" },
        { key: "description", label: "Description", type: "textarea", colSpan: 2 },
      ],
    },
  ],
};

export default function CrmCampaignsPage() {
  return <CrudPage config={config} />;
}
