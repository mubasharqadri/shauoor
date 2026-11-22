import { provinces } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: provinces,
  module: "setup",
  label: "Province",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.countryId ? { countryId: Number(b.countryId) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
