"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartHandshake, Lock, ArrowLeft } from "lucide-react";
import { fetchApi } from "@/lib/http";

export default function ErpLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submitLogin = async (e?: React.FormEvent, customEmail?: string, customPass?: string) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await fetchApi<{ user?: unknown }>(
        "/api/auth/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: customEmail ?? email,
            password: customPass ?? password,
          }),
        },
        "Sign in failed. Please try again."
      );

      if (!result.ok) {
        setError(result.error ?? "Sign in failed. Please try again.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-emerald-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Public Website
        </Link>

        <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-800 text-white flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Shauoor ERP Sign In</h1>
              <p className="text-xs text-slate-500">Staff, Accounts, HR & Field Operations</p>
            </div>
          </div>

          <form onSubmit={(e) => submitLogin(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            {error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 text-white text-sm font-bold hover:bg-emerald-900 disabled:opacity-60 shadow-sm"
            >
              <Lock className="w-4 h-4" />
              {loading ? "Signing in..." : "Sign In to ERP"}
            </button>
          </form>

          <p className="text-xs text-slate-500">Use the credentials issued by your administrator.</p>
        </div>
      </div>
    </div>
  );
}
