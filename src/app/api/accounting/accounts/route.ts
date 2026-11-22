import { accounts } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: accounts,
  module: "accounts",
  label: "Account",
  searchFields: ["code", "name", "type", "partnerClass"],
  defaultOrder: "asc",
  beforeCreate: async (b) => ({
    ...b,
    openingBalance: String(b.openingBalance ?? "0"),
    isControl: Boolean(b.isControl),
    active: b.active !== undefined ? Boolean(b.active) : true,
  }),
});
export const GET = h.GET;
export const POST = h.POST;
