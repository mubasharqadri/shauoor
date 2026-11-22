import { roles } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: roles,
  module: "roles",
  label: "Role",
  searchFields: ["name", "description"],
  defaultOrder: "asc",
  beforeCreate: async (b) => ({
    ...b,
    permissions: Array.isArray(b.permissions) ? b.permissions : [],
  }),
});
export const GET = h.GET;
export const POST = h.POST;
