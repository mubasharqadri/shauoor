"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchApi } from "@/lib/http";
import { HeartHandshake, ArrowLeft, Lock } from "lucide-react";

export default function DonorLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("donor@demo.org");
  const [password, setPassword] = useState("donor123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await fetchApi(
        "/api/portal/donor/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        },
        "Donor sign in failed. Please try again."
      );

      if (!result.ok) {
        setError(result.error ?? "Donor sign in failed. Please try again.");
        return;
      }

      router.push("/donor/dashboard");
    } catch {
      setError("Donor sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-5">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> Public Website
        </Link>

        <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Donor Impact Portal</h1>
              <p className="text-xs text-slate-500">Track receipts, monthly support & beneficiary impact</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Portal Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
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
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 text-white text-sm font-bold hover:bg-emerald-900"
            >
              <Lock className="w-4 h-4" />
              {loading ? "Signing in..." : "Open My Donor Portal"}
            </button>
          </form>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950">
            <strong>Demo Credentials:</strong> <code>donor@demo.org</code> / <code>donor123</code>
          </div>
        </div>
      </div>
    </div>
  );
}
