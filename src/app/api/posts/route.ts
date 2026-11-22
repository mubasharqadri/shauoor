import { posts } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: posts,
  module: "posts",
  label: "Post",
  searchFields: ["title", "category", "author"],
  beforeCreate: async (b) => ({
    ...b,
    slug:
      b.slug ||
      String(b.title || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    published: b.published !== undefined ? Boolean(b.published) : true,
    publishedAt: b.publishedAt || new Date().toISOString().slice(0, 10),
  }),
});
export const GET = h.GET;
export const POST = h.POST;
