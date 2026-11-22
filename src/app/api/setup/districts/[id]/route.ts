import { districts } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: districts,
  module: "setup",
  label: "District",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.provinceId ? { provinceId: Number(b.provinceId) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
