"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/Providers";
import { Users, LogOut, Compass, Upload, CheckCircle2 } from "lucide-react";
import { readJson } from "@/lib/http";

export default function VolunteerDashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    missionId: "",
    outcome: "success",
    location: "",
    feedback: "",
    shareOnWebsite: true,
    mediaUrls: [] as string[],
  });
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["volunteer-portal-dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/portal/volunteer/dashboard");
      if (res.status === 401) {
        router.push("/volunteer/login");
        throw new Error("Unauthorized");
      }
      return readJson(res);
    },
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await readJson(res);
      if (res.ok && json.url) {
        setForm((p) => ({ ...p, mediaUrls: [...p.mediaUrls, json.url] }));
        toast("Field media uploaded");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitResult = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/portal/volunteer/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Failed to submit");
      toast("Mission outcome submitted!");
      setForm({
        missionId: "",
        outcome: "success",
        location: "",
        feedback: "",
        shareOnWebsite: true,
        mediaUrls: [],
      });
      queryClient.invalidateQueries({ queryKey: ["volunteer-portal-dashboard"] });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Submission failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/portal/volunteer/logout", { method: "POST" });
    router.push("/volunteer/login");
  };

  if (isLoading) {
    return <div className="min-h-screen bg-slate-50 p-10 text-center text-sm text-slate-500">Loading Volunteer Portal...</div>;
  }

  if (error || !data?.volunteer) return null;

  const { volunteer, assignedMissions, results } = data;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-emerald-950 text-white px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Users className="w-7 h-7 text-emerald-300" />
            <div>
              <div className="font-bold text-base">Volunteer Portal — {volunteer.fullName}</div>
              <div className="text-xs text-emerald-200">
                {volunteer.volunteerType} · {volunteer.city || "Pakistan"} · Skills: {volunteer.skills || "General"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/missions" className="text-xs font-semibold text-amber-300 hover:text-amber-200">
              Browse & Join Open Missions
            </Link>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-xs font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Compass className="w-4 h-4 text-emerald-700" /> My Assigned Missions
            </div>
            {assignedMissions.length === 0 ? (
              <div className="text-xs text-slate-500 py-6 text-center">
                No missions assigned yet. Visit <Link href="/missions" className="underline text-emerald-700">Public Missions</Link> to self-join!
              </div>
            ) : (
              <div className="space-y-3">
                {assignedMissions.map((m: { assignmentId: number; missionId: number; title: string; missionType: string; urgency: string; dueDate: string; areaText: string; cityName: string; note: string; notes: string }) => (
                  <div key={m.assignmentId} className="border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="font-bold text-sm text-slate-900">{m.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                        {m.urgency}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      {m.missionType} · {m.areaText} ({m.cityName || "Pakistan"}) · Due: {m.dueDate || "Open"}
                    </div>
                    {m.notes && (
                      <div className="bg-emerald-50 text-emerald-900 p-2 rounded-lg">
                        <strong>Admin Notes:</strong> {m.notes}
                      </div>
                    )}
                    {m.note && (
                      <div className="text-slate-500 italic">Assignment note: {m.note}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Submitted Results History
            </div>
            <div className="space-y-3">
              {(results || []).map((r: { id: number; missionTitle: string; outcome: string; location: string; feedback: string; shareOnWebsite: boolean; mediaUrls?: string[] }) => (
                <div key={r.id} className="border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-900">{r.missionTitle}</span>
                    <span className="uppercase text-emerald-800">{r.outcome}</span>
                  </div>
                  <div className="text-slate-600">{r.feedback}</div>
                  <div className="text-[11px] text-slate-400">
                    Location: {r.location || "-"} · Shared on Website: {r.shareOnWebsite ? "Yes" : "No"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Result Submission Form */}
        <div className="lg:col-span-5">
          <form onSubmit={handleSubmitResult} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 sticky top-6">
            <h2 className="font-bold text-slate-900 text-base">Submit Mission Field Result</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mission *</label>
              <select
                required
                value={form.missionId}
                onChange={(e) => setForm({ ...form, missionId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select assigned mission...</option>
                {assignedMissions.map((m: { missionId: number; title: string }) => (
                  <option key={m.missionId} value={String(m.missionId)}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Outcome</label>
                <select
                  value={form.outcome}
                  onChange={(e) => setForm({ ...form, outcome: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="success">Success</option>
                  <option value="partial">Partial</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Area / GPS"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Field Feedback & Report *</label>
              <textarea
                required
                rows={3}
                value={form.feedback}
                onChange={(e) => setForm({ ...form, feedback: e.target.value })}
                placeholder="Describe beneficiaries served, supplies distributed..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Upload Field Photo / Video</label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/40 text-xs font-semibold text-emerald-800 cursor-pointer">
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading..." : "Attach Photo or Video from Mobile/PC"}
                <input type="file" accept="image/*,video/*" onChange={handleUpload} className="hidden" />
              </label>
              {form.mediaUrls.length > 0 && (
                <div className="text-[11px] text-emerald-700 mt-1">
                  {form.mediaUrls.length} media file(s) attached
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.shareOnWebsite}
                onChange={(e) => setForm({ ...form, shareOnWebsite: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              Share outcome & photos on public website
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-sm font-bold hover:bg-emerald-900 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Result"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
