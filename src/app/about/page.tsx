"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { CheckCircle2, HeartHandshake } from "lucide-react";
import { readJson } from "@/lib/http";

export default function AboutPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["public-about"],
    queryFn: async () => {
      const res = await fetch("/api/public/about");
      return readJson(res);
    },
  });

  const page = data?.page;
  const body = (page?.body || {}) as {
    mission?: string;
    vision?: string;
    history?: string;
    values?: string[];
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full space-y-8">
        <div className="bg-emerald-950 text-white rounded-3xl p-8 sm:p-12 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <HeartHandshake className="w-4 h-4" /> About Our Society
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold">
            {page?.title || "About Shauoor Welfare Society"}
          </h1>
          <p className="text-emerald-100 text-base max-w-3xl">
            {page?.subtitle || "Serving Humanity With Dignity & Transparency"}
          </p>
        </div>

        {isLoading ? (
          <div className="h-48 bg-white rounded-2xl animate-pulse border border-slate-200" />
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
              <h2 className="text-lg font-bold text-emerald-900">Our Mission</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{body.mission}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
              <h2 className="text-lg font-bold text-emerald-900">Our Vision</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{body.vision}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2 md:col-span-2">
              <h2 className="text-lg font-bold text-emerald-900">Our History & Journey</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{body.history}</p>
            </div>
            {Array.isArray(body.values) && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 md:col-span-2">
                <h2 className="text-lg font-bold text-emerald-900">Core Accountability Principles</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {body.values.map((v, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-sm text-slate-800 bg-emerald-50/70 p-3 rounded-xl">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>{v}</span>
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
