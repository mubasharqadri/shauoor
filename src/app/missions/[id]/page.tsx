"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { useToast } from "@/components/Providers";
import { ArrowLeft, MapPin, Users, CheckCircle2 } from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export default function PublicMissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [joining, setJoining] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["public-mission", id],
    queryFn: async () => {
      const res = await fetch(`/api/public/missions/${id}`);
      return readJson(res);
    },
  });

  const m = data?.mission;
  const team = data?.team || [];
  const results = data?.results || [];
  const volSession = data?.volunteerSession;
  const alreadyJoined = data?.alreadyJoined;

  const handleJoin = async () => {
    setJoining(true);
    try {
      const res = await fetch(`/api/public/missions/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Self-joined from public page" }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "Could not join mission");
      toast("You have successfully joined this mission!");
      queryClient.invalidateQueries({ queryKey: ["public-mission", id] });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to join", "error");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full space-y-6">
        <Link
          href="/missions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Missions
        </Link>

        {isLoading ? (
          <div className="h-72 bg-white rounded-2xl animate-pulse" />
        ) : !m ? (
          <div className="bg-white rounded-2xl p-8 text-center text-sm">Mission not found.</div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-900 text-xs font-bold">
                  {m.missionType} · {m.status}
                </span>
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                  Urgency: {m.urgency}
                </span>
              </div>
              <h1 className="text-3xl font-extrabold text-slate-900">{m.title}</h1>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {m.description}
              </p>

              <div className="grid sm:grid-cols-3 gap-3 text-xs bg-slate-50 rounded-2xl p-4 border border-slate-200">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-700" />
                  <span>{m.areaText} ({m.cityName || "Pakistan"})</span>
                </div>
                <div>
                  <strong>Date:</strong> {m.missionDate} {m.dueDate ? `→ ${m.dueDate}` : ""}
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span>
                    {team.length} / {m.maxHelpers} Helpers Assigned
                  </span>
                </div>
              </div>

              {m.notes && (
                <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-amber-950">
                  <strong>Field Brief:</strong> {m.notes}
                </div>
              )}

              <div className="pt-2">
                {volSession ? (
                  alreadyJoined ? (
                    <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" /> You are on this mission team ({volSession.name})
                    </div>
                  ) : (
                    <button
                      onClick={handleJoin}
                      disabled={joining}
                      className="px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-sm font-bold hover:bg-emerald-900 disabled:opacity-50"
                    >
                      {joining ? "Joining..." : "Join This Mission"}
                    </button>
                  )
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/volunteer/login"
                      className="px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
                    >
                      Sign In as Volunteer to Join
                    </Link>
                    <Link
                      href="/volunteer/register"
                      className="px-4 py-2.5 rounded-xl border border-emerald-700 text-emerald-800 text-xs font-bold hover:bg-emerald-50"
                    >
                      Register New Volunteer
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {results.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Verified Field Outcomes</h2>
                <div className="space-y-3">
                  {results.map((r: { id: number; outcome: string; volunteerName: string; feedback: string; location: string; mediaUrls?: string[] }) => (
                    <div key={r.id} className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between font-bold">
                        <span className="text-emerald-800 uppercase">{r.outcome}</span>
                        <span className="text-slate-500">By {r.volunteerName} · {r.location}</span>
                      </div>
                      <p className="text-slate-700 text-sm">{r.feedback}</p>
                      {Array.isArray(r.mediaUrls) && r.mediaUrls.length > 0 && (
                        <div className="flex gap-2 pt-1">
                          {r.mediaUrls.map((u, idx) => (
                            <AppImage key={idx} src={u} alt="Mission media" className="h-24 w-32 object-cover rounded-lg border" />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
