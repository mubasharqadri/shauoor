import { provinces } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: provinces,
  module: "setup",
  label: "Province",
  searchFields: ["name"],
  beforeCreate: async (b) => ({
    ...b,
    countryId: Number(b.countryId),
  }),
  beforeUpdate: async (_id, b) => ({
    ...b,
    countryId: b.countryId ? Number(b.countryId) : undefined,
  }),
});
export const GET = h.GET;
export const POST = h.POST;
