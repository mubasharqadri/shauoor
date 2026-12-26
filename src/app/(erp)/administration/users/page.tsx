"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";

export default function UsersPage() {
  const { data: rolesData } = useQuery<{ rows: Array<{ id: number; name: string }> }>({
    queryKey: ["roles-mini"],
    queryFn: async () => (await fetch("/api/admin/roles")).json(),
  });

  const roleMap = new Map((rolesData?.rows || []).map((r) => [r.id, r.name]));

  const config: CrudPageConfig = {
    title: "ERP Users",
    subtitle: "Manage staff credentials (SHA-256 hashed) & role assignments",
    module: "users",
    tableKey: "users",
    apiUrl: "/api/admin/users",
    defaultValues: { active: true },
    columns: [
      { key: "fullName", label: "Full Name" },
      { key: "email", label: "Email" },
      { key: "roleId", label: "Role", render: (v) => roleMap.get(Number(v)) || `Role #${v}` },
      {
        key: "active",
        label: "Status",
        render: (v) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              v ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
            }`}
          >
            {v ? "Active" : "Inactive"}
          </span>
        ),
      },
      {
        key: "lastLogin",
        label: "Last Login",
        render: (v) => (v ? new Date(String(v)).toLocaleString() : "Never"),
      },
    ],
    sections: [
      {
        title: "Account & Role",
        fields: [
          { key: "fullName", label: "Full Name", type: "text", required: true },
          { key: "email", label: "Email", type: "email", required: true },
          { key: "password", label: "Password (leave blank on edit to keep current)", type: "password" },
          {
            key: "roleId",
            label: "Role",
            type: "select",
            required: true,
            options: (rolesData?.rows || []).map((r) => ({
              value: String(r.id),
              label: r.name,
            })),
          },
          { key: "active", label: "Active Account", type: "checkbox" },
        ],
      },
    ],
  };

  return <CrudPage config={config} />;
}
