"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import ErpShell from "@/components/ErpShell";
import { useToast } from "@/components/Providers";
import { downloadCSV, type ExportColumn } from "@/lib/exports";
import { Download, Upload, CheckCircle2 } from "lucide-react";

const TARGETS: Array<{
  key: string;
  label: string;
  columns: ExportColumn[];
  sample: Record<string, unknown>;
}> = [
  {
    key: "donors",
    label: "Donors",
    columns: [
      { key: "name", label: "Name" },
      { key: "donorType", label: "Donor Type" },
      { key: "mobile", label: "Mobile" },
      { key: "email", label: "Email" },
      { key: "membershipNo", label: "Membership No" },
    ],
    sample: { name: "Ali Raza", donorType: "Individual", mobile: "0300-1234567", email: "ali@mail.pk", membershipNo: "DNR-0101" },
  },
  {
    key: "donees",
    label: "Donees",
    columns: [
      { key: "name", label: "Name" },
      { key: "doneeType", label: "Donee Type" },
      { key: "category", label: "Category" },
      { key: "problemType", label: "Problem Type" },
      { key: "phone", label: "Phone" },
    ],
    sample: { name: "Kausar Bibi", doneeType: "Family", category: "Widow", problemType: "Poverty", phone: "0301-9988776" },
  },
  {
    key: "employees",
    label: "Employees",
    columns: [
      { key: "code", label: "Code" },
      { key: "fullName", label: "Full Name" },
      { key: "designation", label: "Designation" },
      { key: "department", label: "Department" },
      { key: "salary", label: "Salary" },
    ],
    sample: { code: "EMP-050", fullName: "Salman Khan", designation: "Coordinator", department: "Field Operations", salary: 65000 },
  },
  {
    key: "accounts",
    label: "Chart of Accounts",
    columns: [
      { key: "code", label: "Code" },
      { key: "name", label: "Name" },
      { key: "type", label: "Type" },
      { key: "openingBalance", label: "Opening Balance" },
    ],
    sample: { code: "5400", name: "Winter Relief Expense", type: "Expense", openingBalance: 0 },
  },
  {
    key: "costCenters",
    label: "Cost Centers",
    columns: [
      { key: "code", label: "Code" },
      { key: "name", label: "Name" },
      { key: "description", label: "Description" },
    ],
    sample: { code: "CC-WIN", name: "Winter Relief", description: "Blankets & heating" },
  },
  {
    key: "countries",
    label: "Countries",
    columns: [
      { key: "name", label: "Name" },
      { key: "isoCode", label: "ISO Code" },
      { key: "phoneCode", label: "Phone Code" },
    ],
    sample: { name: "United Arab Emirates", isoCode: "AE", phoneCode: "+971" },
  },
  {
    key: "cities",
    label: "Cities",
    columns: [
      { key: "name", label: "City Name" },
      { key: "districtId", label: "District ID" },
    ],
    sample: { name: "Multan", districtId: 1 },
  },
  {
    key: "campaigns",
    label: "Campaigns",
    columns: [
      { key: "name", label: "Campaign Name" },
      { key: "type", label: "Type" },
      { key: "status", label: "Status" },
      { key: "targetAmount", label: "Target Amount" },
    ],
    sample: { name: "Eid Gift Drive", type: "Social", status: "Planned", targetAmount: 400000 },
  },
  {
    key: "leads",
    label: "CRM Leads",
    columns: [
      { key: "name", label: "Lead Name" },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email" },
      { key: "source", label: "Source" },
      { key: "stage", label: "Stage" },
    ],
    sample: { name: "Zeeshan Malik", phone: "0321-5544332", email: "zeeshan@mail.pk", source: "Website", stage: "New" },
  },
];

export default function DatabaseBulkUploadPage() {
  const { toast } = useToast();
  const [targetKey, setTargetKey] = useState(TARGETS[0].key);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [uploading, setUploading] = useState(false);

  const target = TARGETS.find((t) => t.key === targetKey)!;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
    const labelMap = new Map<string, string>();
    target.columns.forEach((c) => {
      labelMap.set(c.label.toLowerCase(), c.key);
      labelMap.set(c.key.toLowerCase(), c.key);
    });
    setRows(
      raw.map((r) => {
        const out: Record<string, unknown> = {};
        Object.entries(r).forEach(([k, v]) => {
          out[labelMap.get(k.trim().toLowerCase()) || k] = v;
        });
        return out;
      })
    );
  };

  const handleUpload = async () => {
    if (rows.length === 0) return;
    setUploading(true);
    try {
      const res = await fetch("/api/database/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: targetKey, rows }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import failed");
      toast(`Uploaded ${json.count} records into ${target.label}!`);
      setRows([]);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <ErpShell
      title="Bulk Database Upload"
      subtitle="9 import targets with CSV template download, client preview & validated batch upload"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {TARGETS.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTargetKey(t.key);
                setRows([]);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                targetKey === t.key
                  ? "bg-emerald-800 text-white border-emerald-800"
                  : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Import Target: {target.label}</h2>
              <p className="text-xs text-slate-500">
                Download CSV template, populate rows, preview & commit to PostgreSQL
              </p>
            </div>
            <button
              onClick={() =>
                downloadCSV(`${target.key}-template`, target.columns, [target.sample])
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold hover:bg-slate-100"
            >
              <Download className="w-4 h-4" /> Download CSV Template
            </button>
          </div>

          <label className="block border-2 border-dashed border-emerald-300 rounded-2xl p-8 text-center cursor-pointer hover:bg-emerald-50/40">
            <Upload className="w-7 h-7 text-emerald-700 mx-auto mb-2" />
            <div className="text-sm font-bold text-slate-800">
              Select CSV or Excel (.xlsx) file for {target.label}
            </div>
            <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} className="hidden" />
          </label>

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" /> Ready to upload {rows.length} row(s)
                </span>
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
                >
                  {uploading ? "Uploading..." : `Commit ${rows.length} Row(s)`}
                </button>
              </div>
              <div className="overflow-x-auto border rounded-xl max-h-64">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      {target.columns.map((c) => (
                        <th key={c.key} className="px-3 py-2">{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.slice(0, 15).map((r, i) => (
                      <tr key={i}>
                        {target.columns.map((c) => (
                          <td key={c.key} className="px-3 py-1.5">{String(r[c.key] ?? "")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </ErpShell>
  );
}
