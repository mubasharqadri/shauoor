import { areas } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: areas,
  module: "setup",
  label: "Area",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.cityId ? { cityId: Number(b.cityId) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
