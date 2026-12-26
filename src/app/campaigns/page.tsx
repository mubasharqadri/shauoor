"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { formatPKR } from "@/lib/exports";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export default function CampaignsPage() {
  const { data, isLoading } = useQuery<{
    campaigns: Array<{
      id: number;
      slug: string;
      name: string;
      type: string;
      status: string;
      targetAmount: string;
      raisedAmount: string;
      description: string;
      coverImage: string;
    }>;
  }>({
    queryKey: ["public-campaigns"],
    queryFn: async () => {
      const res = await fetch("/api/public/campaigns");
      return readJson(res);
    },
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900">Humanitarian Campaigns</h1>
          <p className="text-sm text-slate-600 mt-1">
            All 8 active welfare campaigns — funded transparently through restricted cost centers.
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 bg-white rounded-2xl animate-pulse border border-slate-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(data?.campaigns || []).map((c) => {
              const target = Number(c.targetAmount || 1);
              const raised = Number(c.raisedAmount || 0);
              const pct = Math.min(100, Math.round((raised / target) * 100));
              return (
                <Link
                  key={c.id}
                  href={`/campaigns/${c.slug}`}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-300 transition flex flex-col"
                >
                  <AppImage
                    src={c.coverImage || "/images/hero-welfare.png"}
                    alt={c.name}
                    className="h-48 w-full object-cover"
                  />
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-emerald-700">{c.type}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold">
                          {c.status}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900">{c.name}</h2>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {c.description}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-emerald-800">{formatPKR(raised)} raised</span>
                        <span className="text-slate-500">Goal: {formatPKR(target)} ({pct}%)</span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
