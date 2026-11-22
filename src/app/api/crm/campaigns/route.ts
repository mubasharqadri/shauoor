import { campaigns } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: campaigns,
  module: "campaigns",
  label: "Campaign",
  searchFields: ["name", "slug", "type", "status"],
  beforeCreate: async (b) => ({
    ...b,
    slug:
      b.slug ||
      String(b.name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
  }),
});
export const GET = h.GET;
export const POST = h.POST;
