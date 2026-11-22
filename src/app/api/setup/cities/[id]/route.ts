import { cities } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: cities,
  module: "setup",
  label: "City",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.districtId ? { districtId: Number(b.districtId) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
