"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { ArrowLeft } from "lucide-react";
import AppImage from "@/components/AppImage";
import { readJson } from "@/lib/http";

export default function StoryDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["public-story", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/stories?slug=${slug}`);
      return readJson(res);
    },
  });

  const post = data?.post;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNavbar />
      <main className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-10 w-full space-y-6">
        <Link
          href="/stories"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> All Stories
        </Link>

        {isLoading ? (
          <div className="h-80 bg-white rounded-2xl animate-pulse" />
        ) : !post ? (
          <div className="bg-white rounded-2xl p-8 text-center text-sm">Story not found.</div>
        ) : (
          <article className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <AppImage
              src={post.coverImage || "/images/hero-welfare.png"}
              alt={post.title}
              loading="eager"
              className="w-full h-72 object-cover"
            />
            <div className="p-6 sm:p-8 space-y-4">
              <div className="text-xs font-bold uppercase text-emerald-700">
                {post.category} · {post.publishedAt}
              </div>
              <h1 className="text-3xl font-extrabold text-slate-900">{post.title}</h1>
              <div className="text-xs text-slate-500">By {post.author}</div>
              <div className="text-base text-slate-700 leading-relaxed whitespace-pre-line pt-2 border-t border-slate-100">
                {post.body}
              </div>
            </div>
          </article>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
