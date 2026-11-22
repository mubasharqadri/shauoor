"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartHandshake, Menu, X, ShieldCheck, Users, LogIn } from "lucide-react";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/stories", label: "Stories" },
  { href: "/missions", label: "Missions" },
  { href: "/transparency", label: "Transparency" },
  { href: "/contacts", label: "Contacts" },
];

export default function PublicNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur-md no-print">
      <div className="bg-emerald-950 text-emerald-100 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            Shauoor Welfare Society · Double-Entry Audited NGO · Reg # SW-LHR-2019-8841
          </span>
          <div className="flex items-center gap-4">
            <Link href="/donor/login" className="hover:text-amber-300 transition font-medium">
              Donor Portal
            </Link>
            <Link href="/volunteer/login" className="hover:text-amber-300 transition font-medium">
              Volunteer Portal
            </Link>
            <Link href="/login" className="hover:text-white text-emerald-200 flex items-center gap-1 font-medium">
              <LogIn className="w-3 h-3" /> ERP Staff
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-emerald-800 text-white flex items-center justify-center shadow-sm group-hover:bg-emerald-700 transition">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900 leading-tight">
              Shauoor Welfare Society
            </div>
            <div className="text-[11px] font-medium text-emerald-700">
              Dignity · Compassion · Transparency
            </div>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-emerald-50 text-emerald-900 font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          <Link
            href="/volunteer/register"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold border border-emerald-700 text-emerald-800 hover:bg-emerald-50 transition"
          >
            <Users className="w-4 h-4" /> Join as Volunteer
          </Link>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-800 text-white hover:bg-emerald-900 shadow-sm transition"
          >
            Support a Cause
          </Link>
        </div>

        <button
          onClick={() => setOpen(!open)}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
            >
              {l.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <Link
              href="/donor/login"
              onClick={() => setOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold bg-amber-50 text-amber-900 text-center"
            >
              Donor Portal
            </Link>
            <Link
              href="/volunteer/login"
              onClick={() => setOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold bg-emerald-50 text-emerald-900 text-center"
            >
              Volunteer Portal
            </Link>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white text-center"
            >
              ERP Staff Login
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
