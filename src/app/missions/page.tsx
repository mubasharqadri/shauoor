"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { MapPin, Users, Calendar, ArrowRight } from "lucide-react";
import { readJson } from "@/lib/http";

export default function PublicMissionsPage() {
  const { data, isLoading } = useQuery<{
    missions: Array<{
      id: number;
      title: string;
      missionType: string;
      urgency: string;
      status: string;
      missionDate: string;
      dueDate: string;
      areaText: string;
      cityName: string;
      maxHelpers: number;
      helpersCount: number;
      resultsCount: number;
      description: string;
    }>;
  }>({
    queryKey: ["public-missions"],
    queryFn: async () => {
      const res = await fetch("/api/public/missions");
      return readJson(res);
    },
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">Public Field & Rescue Missions</h1>
            <p className="text-sm text-slate-600 mt-1">
              Open humanitarian drives and completed rescue outcomes. Volunteers can sign in and self-join directly.
            </p>
          </div>
          <Link
            href="/volunteer/register"
            className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
          >
            Become a Helper →
          </Link>
        </div>

        {isLoading ? (
          <div className="h-64 bg-white rounded-2xl animate-pulse" />
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(data?.missions || []).map((m) => (
              <Link
                key={m.id}
                href={`/missions/${m.id}`}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-700">{m.missionType}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        m.urgency === "Critical"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {m.urgency}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{m.title}</h2>
                  <p className="text-xs text-slate-600 line-clamp-3">{m.description}</p>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {m.areaText} {m.cityName ? `(${m.cityName})` : ""}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                      {m.missionDate}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-emerald-800">
                      <Users className="w-3.5 h-3.5" /> {m.helpersCount}/{m.maxHelpers}
                    </span>
                  </div>
                  <div className="text-emerald-800 font-bold flex items-center gap-1 pt-1">
                    View Details & Join <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
