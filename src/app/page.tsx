"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { formatPKR } from "@/lib/exports";
import {
  ArrowRight,
  ShieldCheck,
  HeartHandshake,
  Users,
  Sparkles,
  BookOpen,
  Compass,
  CheckCircle2,
} from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

interface HomePayload {
  company: { name: string; tagline: string } | null;
  stats: {
    totalCollected: number;
    totalDisbursed: number;
    donorsCount: number;
    doneesCount: number;
    livesImpacted: number;
    activeCampaigns: number;
  };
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
  posts: Array<{
    id: number;
    slug: string;
    title: string;
    category: string;
    excerpt: string;
    coverImage: string;
    author: string;
    publishedAt: string;
  }>;
  missions: Array<{
    id: number;
    title: string;
    missionType: string;
    urgency: string;
    status: string;
    areaText: string;
    missionDate: string;
  }>;
}

export default function HomePage() {
  const { data, isLoading } = useQuery<HomePayload>({
    queryKey: ["public-home"],
    queryFn: async () => {
      const res = await fetch("/api/public/home");
      return readJson(res);
    },
  });

  const stats = data?.stats;
  const campaigns = data?.campaigns || [];
  const posts = data?.posts || [];
  const missions = data?.missions || [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative bg-emerald-950 text-white overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <AppImage
            src="/images/hero-welfare.png"
            alt="Humanitarian Relief"
            loading="eager"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/80 border border-emerald-600/50 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              100% Double-Entry Audited NGO Platform
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Serving Humanity With Dignity, Compassion & Radical Transparency.
            </h1>
            <p className="text-base sm:text-lg text-emerald-100/90 max-w-2xl leading-relaxed">
              Shauoor Welfare Society connects generous hearts directly to Maan Ghar mothers, orphan classrooms, emergency medical relief, and clean village water wells — with every rupee tracked on an open general ledger.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/campaigns"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 shadow-lg transition"
              >
                Explore 8 Active Campaigns <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/transparency"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-sm hover:bg-white/20 transition"
              >
                Live Financial Ledger
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                  Live Verified Impact
                </span>
                <span className="text-[11px] bg-emerald-500/20 text-emerald-200 px-2 py-0.5 rounded-full">
                  Real-Time DB
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-900/60 rounded-xl p-3.5 border border-emerald-700/40">
                  <div className="text-[11px] text-emerald-200">Total Collected</div>
                  <div className="text-lg font-extrabold text-white mt-0.5">
                    {isLoading ? "..." : formatPKR(stats?.totalCollected)}
                  </div>
                </div>
                <div className="bg-emerald-900/60 rounded-xl p-3.5 border border-emerald-700/40">
                  <div className="text-[11px] text-emerald-200">Total Disbursed</div>
                  <div className="text-lg font-extrabold text-amber-300 mt-0.5">
                    {isLoading ? "..." : formatPKR(stats?.totalDisbursed)}
                  </div>
                </div>
                <div className="bg-emerald-900/60 rounded-xl p-3.5 border border-emerald-700/40">
                  <div className="text-[11px] text-emerald-200">Lives Touched</div>
                  <div className="text-lg font-extrabold text-white mt-0.5">
                    {isLoading ? "..." : `${stats?.livesImpacted || 0}+`}
                  </div>
                </div>
                <div className="bg-emerald-900/60 rounded-xl p-3.5 border border-emerald-700/40">
                  <div className="text-[11px] text-emerald-200">Active Donors</div>
                  <div className="text-lg font-extrabold text-white mt-0.5">
                    {isLoading ? "..." : stats?.donorsCount || 0}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Link
                  href="/donor/login"
                  className="text-center py-2.5 px-3 rounded-xl bg-white text-emerald-950 font-bold text-xs hover:bg-emerald-50 transition"
                >
                  Donor Portal →
                </Link>
                <Link
                  href="/volunteer/login"
                  className="text-center py-2.5 px-3 rounded-xl bg-emerald-700 text-white font-bold text-xs hover:bg-emerald-600 transition"
                >
                  Volunteer Portal →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Campaigns */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Our Welfare Programs
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Active Relief Campaigns
            </h2>
          </div>
          <Link
            href="/campaigns"
            className="text-sm font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1"
          >
            View all 8 campaigns <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {campaigns.slice(0, 4).map((c) => {
            const target = Number(c.targetAmount || 1);
            const raised = Number(c.raisedAmount || 0);
            const pct = Math.min(100, Math.round((raised / target) * 100));
            return (
              <Link
                key={c.id}
                href={`/campaigns/${c.slug}`}
                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-300 transition flex flex-col"
              >
                <div className="h-44 overflow-hidden bg-slate-100 relative">
                  <AppImage
                    src={c.coverImage || "/images/hero-welfare.png"}
                    alt={c.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-emerald-950/80 text-white text-[11px] font-semibold">
                    {c.status}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-bold text-slate-900 group-hover:text-emerald-800 transition">
                      {c.name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {c.description}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-700 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                      <span className="text-emerald-800">{formatPKR(raised)}</span>
                      <span>{pct}% of {formatPKR(target)}</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Field Missions CTA */}
      <section className="bg-emerald-900 text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Compass className="w-4 h-4" /> Rapid Field Operations
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Join Live Rescue & Relief Missions Near You
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
              Students, doctors, social workers, and citizens can register as volunteers, self-join open field missions, and upload verified field updates directly from mobile.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/missions"
                className="px-5 py-2.5 rounded-xl bg-white text-emerald-950 font-bold text-sm hover:bg-emerald-50"
              >
                Browse Open Missions
              </Link>
              <Link
                href="/volunteer/register"
                className="px-5 py-2.5 rounded-xl border border-emerald-400 text-white font-semibold text-sm hover:bg-emerald-800"
              >
                Register as Helper
              </Link>
            </div>
          </div>

          <div className="space-y-3">
            {missions.map((m) => (
              <Link
                key={m.id}
                href={`/missions/${m.id}`}
                className="block bg-emerald-950/60 border border-emerald-700/60 rounded-xl p-4 hover:border-amber-400/70 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-white">{m.title}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-400/20 text-amber-300">
                    {m.urgency}
                  </span>
                </div>
                <div className="text-xs text-emerald-200 mt-1">
                  {m.missionType} · {m.areaText} · Date: {m.missionDate}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Stories & Columns */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Ground Reports & Columns
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Stories From the Field
            </h2>
          </div>
          <Link
            href="/stories"
            className="text-sm font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1"
          >
            All stories & gallery <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {posts.map((p) => (
            <Link
              key={p.id}
              href={`/stories/${p.slug}`}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
            >
              <AppImage
                src={p.coverImage || "/images/hero-welfare.png"}
                alt={p.title}
                className="h-44 w-full object-cover"
              />
              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase text-emerald-700">
                    {p.category}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-1">{p.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 line-clamp-3">{p.excerpt}</p>
                </div>
                <div className="text-[11px] text-slate-400 pt-2">
                  By {p.author} · {p.publishedAt}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Portals Summary */}
      <section className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
            <HeartHandshake className="w-6 h-6 text-emerald-800" />
            <h3 className="font-bold text-slate-900">Donor Impact Portal</h3>
            <p className="text-xs text-slate-600">
              Track your receipts, month-wise beneficiary allocations, and field photos/videos.
            </p>
            <Link href="/donor/login" className="inline-block text-xs font-bold text-emerald-800 pt-1">
              Sign in (demo: donor@demo.org / donor123) →
            </Link>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
            <Users className="w-6 h-6 text-emerald-800" />
            <h3 className="font-bold text-slate-900">Volunteer Helper Portal</h3>
            <p className="text-xs text-slate-600">
              View assigned missions, submit ground results with photos, and self-join drives.
            </p>
            <Link href="/volunteer/login" className="inline-block text-xs font-bold text-emerald-800 pt-1">
              Sign in (demo: volunteer@demo.org / vol123) →
            </Link>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
            <BookOpen className="w-6 h-6 text-emerald-800" />
            <h3 className="font-bold text-slate-900">Staff NGO ERP</h3>
            <p className="text-xs text-slate-600">
              Full Donations, CRM, HRM, Payroll, Double-Entry Accounting, Audit & Field Ops.
            </p>
            <Link href="/login" className="inline-block text-xs font-bold text-emerald-800 pt-1">
              Staff ERP Login (admin@shauoor.org / admin123) →
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
