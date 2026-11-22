import React from "react";
import Link from "next/link";
import { HeartHandshake, Mail, Phone, MapPin } from "lucide-react";

export default function PublicFooter() {
  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <HeartHandshake className="w-5 h-5 text-emerald-400" />
            Shauoor Welfare Society
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Registered Pakistani non-profit dedicated to Maan Ghar elder sanctuary, orphan education, medical relief, clean water wells, and radical ledger transparency.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Public Programs</h4>
          <ul className="space-y-2 text-sm">
            <li><Link href="/campaigns" className="hover:text-emerald-400 transition">Active Campaigns</Link></li>
            <li><Link href="/missions" className="hover:text-emerald-400 transition">Field Rescue Missions</Link></li>
            <li><Link href="/stories" className="hover:text-emerald-400 transition">Stories & Field Reports</Link></li>
            <li><Link href="/transparency" className="hover:text-emerald-400 transition">Live Financial Ledger</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Portals & Access</h4>
          <ul className="space-y-2 text-sm">
            <li><Link href="/donor/login" className="hover:text-amber-300 transition">Donor Impact Portal</Link></li>
            <li><Link href="/volunteer/login" className="hover:text-emerald-400 transition">Volunteer Helper Portal</Link></li>
            <li><Link href="/volunteer/register" className="hover:text-emerald-400 transition">Volunteer Registration</Link></li>
            <li><Link href="/login" className="hover:text-white transition">Staff ERP Sign In</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Head Office</h4>
          <ul className="space-y-2 text-sm text-slate-400">
            <li className="flex items-start gap-2"><MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> 42-B Block K, Gulberg III, Lahore, Pakistan</li>
            <li className="flex items-center gap-2"><Phone className="w-4 h-4 text-emerald-400 shrink-0" /> +92-42-35861234</li>
            <li className="flex items-center gap-2"><Mail className="w-4 h-4 text-emerald-400 shrink-0" /> info@shauoor.org</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800/80 py-4 px-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Shauoor Welfare Society. All rights reserved. Audited Double-Entry NGO Platform.
      </div>
    </footer>
  );
}
