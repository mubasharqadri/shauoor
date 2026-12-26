"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export default function StoriesPage() {
  const { data, isLoading } = useQuery<{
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
    gallery: Array<{
      id: number;
      title: string;
      url: string;
      mediaType: string;
      linkType: string;
      linkLabel: string;
      caption: string;
    }>;
  }>({
    queryKey: ["public-stories"],
    queryFn: async () => {
      const res = await fetch("/api/public/stories");
      return readJson(res);
    },
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full space-y-12">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Stories, Columns & Field Gallery</h1>
          <p className="text-sm text-slate-600 mt-1">
            Daily columns, ground reports, and photo/video impact updates from our field teams.
          </p>
        </div>

        {isLoading ? (
          <div className="h-64 bg-white rounded-2xl animate-pulse" />
        ) : (
          <>
            <div className="grid md:grid-cols-3 gap-6">
              {(data?.posts || []).map((p) => (
                <Link
                  key={p.id}
                  href={`/stories/${p.slug}`}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                >
                  <AppImage
                    src={p.coverImage || "/images/hero-welfare.png"}
                    alt={p.title}
                    className="h-48 w-full object-cover"
                  />
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-emerald-700">
                        {p.category}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900 mt-1">{p.title}</h2>
                      <p className="text-xs text-slate-600 mt-1.5">{p.excerpt}</p>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {p.author} · {p.publishedAt}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-slate-900">Photo & Video Impact Gallery</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(data?.gallery || []).map((m) => (
                  <div key={m.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                    {m.mediaType === "video" ? (
                      <video src={m.url} controls className="h-44 w-full object-cover bg-black" />
                    ) : (
                      <AppImage src={m.url} alt={m.title} className="h-44 w-full object-cover" />
                    )}
                    <div className="p-3.5 text-xs space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold text-[10px]">
                        {m.linkType}
                      </span>
                      <div className="font-bold text-slate-900">{m.title}</div>
                      <div className="text-slate-600">{m.caption}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
