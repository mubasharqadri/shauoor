import { cities } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: cities,
  module: "setup",
  label: "City",
  searchFields: ["name"],
  beforeCreate: async (b) => ({
    ...b,
    districtId: Number(b.districtId),
  }),
});
export const GET = h.GET;
export const POST = h.POST;
