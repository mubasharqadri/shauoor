"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { formatPKR } from "@/lib/exports";
import { ArrowLeft, Calendar, CheckCircle2 } from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export default function CampaignDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["public-campaign", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/campaigns?slug=${slug}`);
      return readJson(res);
    },
  });

  const c = data?.campaign;
  const media = data?.media || [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full space-y-6">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Campaigns
        </Link>

        {isLoading ? (
          <div className="h-80 bg-white rounded-2xl animate-pulse" />
        ) : !c ? (
          <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-600">
            Campaign not found.
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <AppImage
              src={c.coverImage || "/images/hero-welfare.png"}
              alt={c.name}
              loading="eager"
              className="w-full h-72 object-cover"
            />
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-900 text-xs font-bold">
                  {c.status} · {c.type}
                </span>
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {c.startDate} → {c.endDate}
                </span>
              </div>

              <h1 className="text-3xl font-extrabold text-slate-900">{c.name}</h1>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {c.description}
              </p>

              <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-baseline">
                  <span className="text-xl font-extrabold text-emerald-900">
                    {formatPKR(c.raisedAmount)} raised
                  </span>
                  <span className="text-xs font-semibold text-slate-600">
                    Target: {formatPKR(c.targetAmount)}
                  </span>
                </div>
                <div className="w-full h-3 bg-white rounded-full overflow-hidden border border-emerald-200">
                  <div
                    className="h-full bg-emerald-700 rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((Number(c.raisedAmount) / Number(c.targetAmount || 1)) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> Every donation issues an audited receipt & voucher
                  </div>
                  <Link
                    href="/contacts"
                    className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900"
                  >
                    Pledge / Contact Coordinator
                  </Link>
                </div>
              </div>

              {media.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Field Media Updates</h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {media.map((m: { id: number; url: string; title: string; caption: string }) => (
                      <div key={m.id} className="border border-slate-200 rounded-xl overflow-hidden">
                        <AppImage src={m.url} alt={m.title} className="h-40 w-full object-cover" />
                        <div className="p-3 text-xs">
                          <div className="font-bold text-slate-900">{m.title}</div>
                          <div className="text-slate-600 mt-0.5">{m.caption}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
