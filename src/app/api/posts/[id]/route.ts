import { posts } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: posts,
  module: "posts",
  label: "Post",
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
