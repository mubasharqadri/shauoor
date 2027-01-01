"use client";

import React, { useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { readJson } from "@/lib/http";

export default function CnicNadraInput({
  value,
  onChange,
  onVerified,
}: {
  value: string;
  onChange: (val: string) => void;
  onVerified?: (data: {
    nadraVerified: boolean;
    fullName?: string;
    fatherHusbandGuardian?: string;
    dob?: string;
    gender?: string;
    currentAddress?: string;
  }) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleVerify = async () => {
    if (!value) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/hrm/nadra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnic: value }),
      });
      const json = await readJson(res);
      if (!res.ok) {
        setMsg({ ok: false, text: json.error || "Verification failed" });
        return;
      }
      if (json.record) {
        setMsg({ ok: true, text: `Local record: ${json.record.fullName} (Not NADRA verified)` });
        onVerified?.({
          nadraVerified: json.verified === true,
          fullName: json.record.fullName,
          fatherHusbandGuardian: json.record.fatherName,
          dob: json.record.dob,
          gender: json.record.gender,
          currentAddress: json.record.address,
        });
      } else {
        setMsg({ ok: true, text: json.source || "NADRA Format Verified" });
        onVerified?.({ nadraVerified: json.verified === true });
      }
    } catch {
      setMsg({ ok: false, text: "NADRA service unavailable" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex gap-1.5">
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder="35202-1234567-1"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleVerify}
          disabled={loading || !value}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50 shrink-0"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5" />
          )}
          NADRA Verify
        </button>
      </div>
      {msg && (
        <div
          className={`text-[11px] font-medium ${
            msg.ok ? "text-emerald-700" : "text-rose-600"
          }`}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}
