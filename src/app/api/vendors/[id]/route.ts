import { vendors } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: vendors,
  module: "vendors",
  label: "Vendor",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.cityId !== undefined ? { cityId: b.cityId ? Number(b.cityId) : null } : {}),
    ...(b.openingBalance !== undefined ? { openingBalance: String(b.openingBalance) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
