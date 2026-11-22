import { vendors } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: vendors,
  module: "vendors",
  label: "Vendor",
  searchFields: ["name", "vendorType", "ntn", "phone", "email"],
  beforeCreate: async (b) => ({
    ...b,
    cityId: b.cityId ? Number(b.cityId) : null,
    openingBalance: String(b.openingBalance ?? "0"),
  }),
});
export const GET = h.GET;
export const POST = h.POST;
