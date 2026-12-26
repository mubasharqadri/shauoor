"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import { POST_CATEGORIES } from "@/lib/options";

const config: CrudPageConfig = {
  title: "Posts & Columns",
  subtitle: "Publish daily columns, ground reports, and stories to the public website",
  module: "posts",
  tableKey: "posts",
  apiUrl: "/api/posts",
  defaultValues: { category: "Story", published: true, publishedAt: new Date().toISOString().slice(0, 10) },
  filterOptions: [{ key: "category", label: "Category", options: POST_CATEGORIES }],
  columns: [
    { key: "title", label: "Title" },
    { key: "category", label: "Category" },
    { key: "author", label: "Author" },
    { key: "publishedAt", label: "Date" },
    { key: "published", label: "Published", render: (v) => (v ? "Live" : "Draft") },
  ],
  sections: [
    {
      title: "Article Content",
      fields: [
        { key: "title", label: "Title", type: "text", required: true },
        { key: "slug", label: "Slug", type: "text", placeholder: "auto-from-title" },
        { key: "category", label: "Category", type: "select", options: POST_CATEGORIES },
        { key: "author", label: "Author", type: "text" },
        { key: "publishedAt", label: "Publish Date", type: "date" },
        { key: "published", label: "Published on Website", type: "checkbox" },
        { key: "coverImage", label: "Cover Image", type: "photo", colSpan: 2 },
        { key: "excerpt", label: "Excerpt", type: "textarea", colSpan: 2 },
        { key: "body", label: "Article Body", type: "textarea", colSpan: 2 },
      ],
    },
  ],
};

export default function PostsPage() {
  return <CrudPage config={config} />;
}
