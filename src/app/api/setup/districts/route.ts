import { districts } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: districts,
  module: "setup",
  label: "District",
  searchFields: ["name"],
  beforeCreate: async (b) => ({
    ...b,
    provinceId: Number(b.provinceId),
  }),
});
export const GET = h.GET;
export const POST = h.POST;
